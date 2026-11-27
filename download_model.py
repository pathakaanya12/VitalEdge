"""
Aegis AI - Model Setup & Pre-caching Script
Verifies and pre-caches models required for offline deployment.

Usage:
    .venv\\Scripts\\python download_model.py
"""
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent

def main():
    print("=" * 60)
    print("  Aegis AI - Model Setup & Verification")
    print("=" * 60)

    # Check virtual environment
    is_venv = hasattr(sys, 'real_prefix') or (sys.base_prefix != sys.prefix)
    if not is_venv:
        print("[WARNING] Running outside of a virtual environment.")
        print("          It is highly recommended to activate your .venv first.")
        print()

    # 1. Pre-cache InsightFace model pack
    print("[1/1] Pre-caching InsightFace buffalo_l model pack...")
    print("      (This downloads ~300 MB of models to ~/.insightface/models/)")
    try:
        from insightface.app import FaceAnalysis
        # Instantiating the app with CPU provider downloads the pack automatically if missing
        app = FaceAnalysis(name="buffalo_l", providers=["CPUExecutionProvider"])
        app.prepare(ctx_id=0, det_size=(640, 640))
        print("      [OK] InsightFace buffalo_l pack is fully loaded and ready!")
    except Exception as e:
        print(f"      [ERROR] Failed to load/download InsightFace pack: {e}")
        print("      Make sure you have internet access on first run.")
        sys.exit(1)

    print("\n" + "=" * 60)
    print("  [OK] Aegis AI models are fully verified and cached!")
    print("  The application is ready for offline/CPU deployment.")
    print("=" * 60)
    print("\nRun the application:")
    print("  Terminal 1: run_backend.bat")
    print("  Terminal 2: run_frontend.bat")

if __name__ == "__main__":
    main()
