use serde::{Deserialize, Serialize};
use std::io::Write;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::time::Instant;
use tauri::Manager;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EngineStatus {
    pub available: bool,
    pub version: Option<String>,
    pub path: Option<String>,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VariableDef {
    pub name: String,
    pub value: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EvalRequest {
    pub expression: String,
    pub angle_unit: String, // "rad" | "deg" | "grad"
    pub exact_mode: String, // "auto" | "exact" | "approx"
    #[serde(default)]
    pub variables: Vec<VariableDef>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BaseReads {
    pub dec: String,
    pub hex: String,
    pub bin: String,
    pub oct: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EvalResponse {
    pub ok: bool,
    pub formatted: String,
    pub exact: Option<String>,
    pub approx: Option<String>,
    pub base_reads: Option<BaseReads>,
    pub warnings: Vec<String>,
    pub error: Option<String>,
    pub duration_ms: u64,
}

pub fn find_qalc_binary() -> Option<PathBuf> {
    let candidates = [
        "qalc",
        r"C:\Program Files\Qalculate\qalc.exe",
        r"C:\Program Files (x86)\Qalculate\qalc.exe",
        r"C:\msys64\mingw64\bin\qalc.exe",
    ];

    for candidate in candidates {
        let mut cmd = Command::new(candidate);
        cmd.arg("--version");
        #[cfg(target_os = "windows")]
        cmd.creation_flags(CREATE_NO_WINDOW);

        if let Ok(output) = cmd.output() {
            if output.status.success() {
                return Some(PathBuf::from(candidate));
            }
        }
    }
    None
}

fn run_qalc(bin: &PathBuf, args: &[String]) -> Result<(String, String, bool), String> {
    let mut cmd = Command::new(bin);
    cmd.args(args);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let output = cmd
        .output()
        .map_err(|e| format!("Failed to execute qalc: {e}"))?;

    let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
    Ok((stdout, stderr, output.status.success()))
}

fn run_qalc_with_vars(
    bin: &PathBuf,
    angle_unit: &str,
    exact_mode: &str,
    variables: &[VariableDef],
    expression: &str,
) -> Result<(String, String, bool), String> {
    let angle = match angle_unit {
        "deg" => "deg",
        "grad" => "grad",
        _ => "rad",
    };
    let appr = match exact_mode {
        "exact" => "0",
        "approx" => "2",
        _ => "1",
    };

    let mut cmd = Command::new(bin);
    cmd.arg("-t")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to execute qalc: {e}"))?;

    if let Some(mut stdin) = child.stdin.take() {
        let _ = writeln!(stdin, "set angle {angle}");
        let _ = writeln!(stdin, "set appr {appr}");
        for var in variables {
            let n = var.name.replace(['\r', '\n'], "");
            let v = var.value.replace(['\r', '\n'], " ");
            if !n.is_empty() && !v.is_empty() {
                let _ = writeln!(stdin, "{n}:={v}");
            }
        }
        let clean_expr = expression.replace(['\r', '\n'], " ");
        let _ = writeln!(stdin, "{clean_expr}");
        // Closing stdin causes qalc to evaluate and exit cleanly
    }

    let output = child
        .wait_with_output()
        .map_err(|e| format!("Failed waiting for qalc: {e}"))?;

    let raw_out = String::from_utf8_lossy(&output.stdout);
    let last_result = extract_last_piped_result(&raw_out);
    let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
    Ok((last_result, stderr, output.status.success()))
}

pub fn extract_last_piped_result(raw_out: &str) -> String {
    // In piped interactive mode, each command is echoed as `> <cmd>` followed by result lines.
    // The final `>` (trailing empty prompt) appears at the end.
    let mut last_block: Vec<String> = Vec::new();
    let mut current: Vec<String> = Vec::new();

    for line in raw_out.lines() {
        let trimmed = line.trim();
        if trimmed.starts_with('>') {
            if !current.is_empty() {
                last_block = std::mem::take(&mut current);
            }
        } else if !trimmed.is_empty() {
            current.push(trimmed.to_string());
        }
    }
    if !current.is_empty() {
        last_block = current;
    }

    last_block.join(" ")
}

pub fn build_qalc_args(angle_unit: &str, exact_mode: &str, expression: &str) -> Vec<String> {
    let angle = match angle_unit {
        "deg" => "angle deg",
        "grad" => "angle grad",
        _ => "angle rad",
    };
    let appr = match exact_mode {
        "exact" => "appr 0",
        "approx" => "appr 2",
        _ => "appr 1",
    };

    vec![
        "-t".to_string(),
        "-s".to_string(),
        angle.to_string(),
        "-s".to_string(),
        appr.to_string(),
        "--".to_string(),
        expression.to_string(),
    ]
}

fn should_fetch_exact(expr: &str, stdout: &str) -> bool {
    if !stdout.contains('.') {
        return false;
    }
    let lower = expr.to_lowercase();
    lower.contains('/')
        || lower.contains('^')
        || lower.contains("sqrt")
        || lower.contains("cbrt")
        || lower.contains("root")
        || lower.contains("sin")
        || lower.contains("cos")
        || lower.contains("tan")
        || lower.contains("log")
        || lower.contains("ln")
        || lower.contains("pi")
}

pub fn parse_base_reads(value: &str) -> Option<BaseReads> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return None;
    }

    let parsed: i128 = if let Some(hex) = trimmed.strip_prefix("0x").or_else(|| trimmed.strip_prefix("0X")) {
        i128::from_str_radix(hex, 16).ok()?
    } else if let Some(bin) = trimmed.strip_prefix("0b").or_else(|| trimmed.strip_prefix("0B")) {
        i128::from_str_radix(bin, 2).ok()?
    } else if let Some(oct) = trimmed.strip_prefix("0o").or_else(|| trimmed.strip_prefix("0O")) {
        i128::from_str_radix(oct, 8).ok()?
    } else {
        trimmed.parse::<i128>().ok()?
    };

    let (hex, bin, oct) = if parsed >= 0 {
        (
            format!("0x{:X}", parsed),
            format!("0b{:b}", parsed),
            format!("0o{:o}", parsed),
        )
    } else {
        let abs_u64 = parsed.unsigned_abs() as u64;
        let twos = (!abs_u64).wrapping_add(1);
        (
            format!("-0x{:X} (64b: 0x{:016X})", abs_u64, twos),
            format!("-0b{:b}", abs_u64),
            format!("-0o{:o}", abs_u64),
        )
    };

    Some(BaseReads {
        dec: parsed.to_string(),
        hex,
        bin,
        oct,
    })
}

#[tauri::command]
async fn check_engine_status() -> EngineStatus {
    tauri::async_runtime::spawn_blocking(|| match find_qalc_binary() {
        Some(bin) => match run_qalc(&bin, &["--version".to_string()]) {
            Ok((stdout, _, true)) => EngineStatus {
                available: true,
                version: Some(stdout),
                path: Some(bin.to_string_lossy().to_string()),
                error: None,
            },
            Ok((_, stderr, false)) => EngineStatus {
                available: false,
                version: None,
                path: Some(bin.to_string_lossy().to_string()),
                error: Some(if stderr.is_empty() {
                    "qalc returned non-zero status".to_string()
                } else {
                    stderr
                }),
            },
            Err(e) => EngineStatus {
                available: false,
                version: None,
                path: None,
                error: Some(e),
            },
        },
        None => EngineStatus {
            available: false,
            version: None,
            path: None,
            error: Some("qalc executable not found. Please install Qalculate!.".to_string()),
        },
    })
    .await
    .unwrap_or_else(|e| EngineStatus {
        available: false,
        version: None,
        path: None,
        error: Some(format!("Task failed: {e}")),
    })
}

#[tauri::command]
async fn evaluate_expression(req: EvalRequest) -> EvalResponse {
    tauri::async_runtime::spawn_blocking(move || {
        let start = Instant::now();
        let expr = req.expression.trim();
        if expr.is_empty() {
            return EvalResponse {
                ok: true,
                formatted: String::new(),
                exact: None,
                approx: None,
                base_reads: None,
                warnings: vec![],
                error: None,
                duration_ms: 0,
            };
        }

        let Some(bin) = find_qalc_binary() else {
            return EvalResponse {
                ok: false,
                formatted: String::new(),
                exact: None,
                approx: None,
                base_reads: None,
                warnings: vec![],
                error: Some("qalc executable not found on system.".to_string()),
                duration_ms: start.elapsed().as_millis() as u64,
            };
        };

        let eval_res = if req.variables.is_empty() {
            let args = build_qalc_args(&req.angle_unit, &req.exact_mode, expr);
            run_qalc(&bin, &args)
        } else {
            run_qalc_with_vars(&bin, &req.angle_unit, &req.exact_mode, &req.variables, expr)
        };

        match eval_res {
            Ok((stdout, stderr, success)) => {
                let warnings: Vec<String> = stderr
                    .lines()
                    .map(|l| l.trim().to_string())
                    .filter(|l| !l.is_empty())
                    .collect();

                let mut exact: Option<String> = None;
                let mut approx: Option<String> = None;

                if req.exact_mode == "auto"
                    && success
                    && !stdout.is_empty()
                    && should_fetch_exact(expr, &stdout)
                {
                    let exact_res = if req.variables.is_empty() {
                        let exact_args = build_qalc_args(&req.angle_unit, "exact", expr);
                        run_qalc(&bin, &exact_args)
                    } else {
                        run_qalc_with_vars(&bin, &req.angle_unit, "exact", &req.variables, expr)
                    };
                    if let Ok((exact_out, _, true)) = exact_res {
                        if !exact_out.is_empty() && exact_out != stdout {
                            exact = Some(exact_out);
                            approx = Some(stdout.clone());
                        }
                    }
                }

                let base_reads = parse_base_reads(&stdout);
                let is_ok = success && !stdout.is_empty();
                let err_msg = if is_ok {
                    None
                } else if !stderr.is_empty() {
                    Some(stderr)
                } else if stdout.is_empty() {
                    Some("No result returned".to_string())
                } else {
                    Some(format!("Evaluation failed: {stdout}"))
                };

                EvalResponse {
                    ok: is_ok,
                    formatted: stdout,
                    exact,
                    approx,
                    base_reads,
                    warnings,
                    error: err_msg,
                    duration_ms: start.elapsed().as_millis() as u64,
                }
            }
            Err(e) => EvalResponse {
                ok: false,
                formatted: String::new(),
                exact: None,
                approx: None,
                base_reads: None,
                warnings: vec![],
                error: Some(e),
                duration_ms: start.elapsed().as_millis() as u64,
            },
        }
    })
    .await
    .unwrap_or_else(|e| EvalResponse {
        ok: false,
        formatted: String::new(),
        exact: None,
        approx: None,
        base_reads: None,
        warnings: vec![],
        error: Some(format!("Task failed: {e}")),
        duration_ms: 0,
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let hotkey = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyQ);

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, shortcut, event| {
                    if shortcut == &hotkey && event.state() == ShortcutState::Pressed {
                        if let Some(win) = app.get_webview_window("main") {
                            let visible = win.is_visible().unwrap_or(true);
                            let focused = win.is_focused().unwrap_or(false);
                            if visible && focused {
                                let _ = win.hide();
                            } else {
                                let _ = win.show();
                                let _ = win.set_focus();
                            }
                        }
                    }
                })
                .build(),
        )
        .setup(move |app| {
            let _ = app.global_shortcut().register(hotkey);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            check_engine_status,
            evaluate_expression
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_base_reads_decimal() {
        let res = parse_base_reads("255").expect("should parse 255");
        assert_eq!(res.dec, "255");
        assert_eq!(res.hex, "0xFF");
        assert_eq!(res.bin, "0b11111111");
        assert_eq!(res.oct, "0o377");
    }

    #[test]
    fn test_parse_base_reads_non_integer() {
        assert!(parse_base_reads("5.65685").is_none());
        assert!(parse_base_reads("14503.77 psi").is_none());
        assert!(parse_base_reads("").is_none());
    }

    #[test]
    fn test_build_qalc_args() {
        let args = build_qalc_args("deg", "exact", "sin(30)");
        assert_eq!(
            args,
            vec!["-t", "-s", "angle deg", "-s", "appr 0", "--", "sin(30)"]
        );
    }

    #[test]
    fn test_should_fetch_exact() {
        assert!(should_fetch_exact("sqrt(32)", "5.656854249"));
        assert!(!should_fetch_exact("8", "8"));
        assert!(!should_fetch_exact("8.5 + 1", "9.5"));
    }

    #[test]
    fn test_extract_last_piped_result() {
        let sample = "> d:=25 mm\n\n  25 mm\n\n> F:=12 kN\n\n  12 kN\n\n> F / (pi * (d/2)^2) to MPa\n\n  24.44619926 MPa\n\n> \n";
        assert_eq!(extract_last_piped_result(sample), "24.44619926 MPa");
    }
}
