# OWASP ZAP Configuration for GCG

## Local Installation (Windows)
OWASP ZAP is not pre-installed in this environment. Install ZAP locally before running active/passive ZAP scans:
```powershell
winget install --id zaproxy.zap -e
# or via Chocolatey:
choco install owasp-zap -y
# or via Docker:
docker pull ghcr.io/zaproxy/zaproxy:stable
```

## Running Passive & Safe API Scan Against Isolated Local/Staging Target
1. Start the isolated local/staging server (never production).
2. Run ZAP Automation Framework:
```powershell
zap.bat -cmd -autorun security/zap/zap.yaml
```
3. Reports are written to `security/zap/reports/zap-report.html` and `zap-report.json`.
