"""
Aegis AI - Age Acceleration Analysis
Calculates and classifies the Age Acceleration Score.
"""
from typing import Dict, Any


# Thresholds for classification
ACCELERATED_THRESHOLD = 5.0    # Biologically older by >5 years
DECELERATED_THRESHOLD = -5.0   # Biologically younger by >5 years

# Health tips mapped to acceleration status
HEALTH_TIPS = {
    "Accelerated": [
        "Increase sun protection (SPF 50+) daily",
        "Improve sleep quality — aim for 7-9 hours",
        "Reduce processed sugar and alcohol intake",
        "Add antioxidant-rich foods (berries, green tea)",
        "Consider collagen-supporting supplements (Vitamin C, retinol)",
        "Stay hydrated — minimum 2L water daily",
        "Manage stress with meditation or exercise",
    ],
    "Normal": [
        "Maintain your current healthy lifestyle",
        "Continue daily SPF application",
        "Keep up regular exercise (3-5x/week)",
        "Stay consistent with skincare routine",
        "Annual dermatology check-up recommended",
    ],
    "Decelerated": [
        "Excellent ageing profile — keep it up!",
        "Your lifestyle choices are protecting your skin",
        "Continue antioxidant-rich diet",
        "Maintain current sleep and stress management",
        "Share your wellness secrets!",
    ],
}

# Emoji indicators
STATUS_EMOJI = {
    "Accelerated": "⚠️",
    "Normal": "✅",
    "Decelerated": "🌟",
}

# Color codes for UI
STATUS_COLORS = {
    "Accelerated": "#FF4757",
    "Normal": "#2ED573",
    "Decelerated": "#1E90FF",
}


def calculate_acceleration(biological_age: float, chronological_age: float) -> Dict[str, Any]:
    """
    Calculate age acceleration score and return full analysis.

    Args:
        biological_age: Predicted biological age from model.
        chronological_age: User's actual chronological age.

    Returns:
        Dict with score, status, interpretation, tips, color.
    """
    score = round(biological_age - chronological_age, 1)

    if score > ACCELERATED_THRESHOLD:
        status = "Accelerated"
        interpretation = (
            f"Your skin shows signs of ageing approximately "
            f"{abs(score):.1f} years faster than your calendar age. "
            "This may be influenced by lifestyle, environment, or genetics."
        )
    elif score < DECELERATED_THRESHOLD:
        status = "Decelerated"
        interpretation = (
            f"Impressive! Your skin appears approximately "
            f"{abs(score):.1f} years younger than your calendar age. "
            "You are ageing at a slower rate than average."
        )
    else:
        status = "Normal"
        interpretation = (
            f"Your biological age is within the normal range of your "
            f"chronological age (difference: {score:+.1f} years). "
            "You are ageing at an expected rate."
        )

    # Severity level for Accelerated
    severity = None
    if status == "Accelerated":
        if score > 15:
            severity = "High"
        elif score > 10:
            severity = "Moderate"
        else:
            severity = "Mild"

    # Percentile estimate (simplified)
    percentile = _estimate_percentile(score)

    return {
        "score": score,
        "status": status,
        "emoji": STATUS_EMOJI[status],
        "color": STATUS_COLORS[status],
        "interpretation": interpretation,
        "severity": severity,
        "percentile": percentile,
        "health_tips": HEALTH_TIPS[status],
        "biological_age": biological_age,
        "chronological_age": chronological_age,
    }


def _estimate_percentile(score: float) -> int:
    """
    Estimate what percentile this acceleration score falls in
    relative to a population (simplified normal distribution assumption,
    mean=0, std=6).
    """
    import math
    # CDF of normal distribution
    z = score / 6.0
    cdf = 0.5 * (1.0 + math.erf(z / math.sqrt(2)))
    return int(round(cdf * 100))


def get_acceleration_gauge_data(score: float) -> Dict[str, Any]:
    """
    Return data for rendering a gauge/speedometer chart.
    Score range: -20 (very decelerated) to +20 (very accelerated).
    """
    clamped = max(-20.0, min(20.0, score))
    # Normalize to 0-100 for gauge
    normalized = (clamped + 20.0) / 40.0 * 100.0
    return {
        "raw_score": score,
        "clamped_score": clamped,
        "gauge_value": round(normalized, 1),
        "min": -20,
        "max": 20,
        "zones": [
            {"label": "Decelerated", "range": [-20, -5], "color": "#1E90FF"},
            {"label": "Normal", "range": [-5, 5], "color": "#2ED573"},
            {"label": "Accelerated", "range": [5, 20], "color": "#FF4757"},
        ],
    }
