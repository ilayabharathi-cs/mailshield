import re
import datetime
from io import BytesIO
from typing import List
import json
import joblib
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

app = FastAPI(title="MailShield API", description="FastAPI Phishing Email Detection Platform")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load Serialized Model & Vectorizer
try:
    model = joblib.load('model.joblib')
    vectorizer = joblib.load('vectorizer.joblib')
except Exception as e:
    model = None
    vectorizer = None
    print(f"Error loading model/vectorizer: {e}")

# Suspicious keywords for indicators list
SUSPICIOUS_KEYWORDS = [
    "urgent", "verify", "password", "login", 
    "account suspended", "reward", "bank", "click here"
]

# Risk domains & TLDs to flag
SUSPICIOUS_TLDS = ['.xyz', '.info', '.top', '.club', '.online', '.net']
URL_SHORTENERS = ['bit.ly', 'goo.gl', 't.co', 'tinyurl.com']

class EmailAnalysisRequest(BaseModel):
    text: str

def extract_urls(text: str) -> List[str]:
    # Extract matching URL regex patterns
    pattern = r'https?://[^\s<>"]+|www\.[^\s<>"]+'
    return re.findall(pattern, text)

def analyze_url(url: str):
    findings = []
    # Check IP-based URL
    ip_pattern = r'https?://\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}'
    if re.search(ip_pattern, url):
        findings.append("IP-based URL detected (often used to mask malicious servers)")
    
    # Check TLD
    lower_url = url.lower()
    for tld in SUSPICIOUS_TLDS:
        if tld in lower_url:
            findings.append(f"Suspicious TLD ({tld}) detected")
            break
            
    # Check Shorteners
    for shortener in URL_SHORTENERS:
        if shortener in lower_url:
            findings.append(f"URL Shortener ({shortener}) used to hide landing page")
            break
            
    # Generic domain checks
    if any(keyword in lower_url for keyword in ["verify", "secure", "bank", "login", "update"]):
        findings.append("URL contains sensitive phishing keyword (e.g. verify, secure, bank)")
        
    return {
        "url": url,
        "findings": findings,
        "risk_level": "High" if len(findings) > 0 else "Low"
    }

@app.post("/api/analyze")
def analyze_email(payload: EmailAnalysisRequest):
    text = payload.text
    if not text.strip():
        raise HTTPException(status_code=400, detail="Email content cannot be empty.")
        
    # 1. Preprocessing & Keyword Analysis
    detected_keywords = []
    lower_text = text.lower()
    for kw in SUSPICIOUS_KEYWORDS:
        if kw in lower_text:
            detected_keywords.append(kw)
            
    # 2. URL Extraction & Analysis
    urls = extract_urls(text)
    analyzed_urls = [analyze_url(url) for url in urls]
    
    # 3. Model Inference (Random Forest)
    prediction = "Safe"
    confidence = 0.0
    
    if model and vectorizer:
        transformed = vectorizer.transform([text])
        pred_val = model.predict(transformed)[0]
        probs = model.predict_proba(transformed)[0]
        prediction = "Phishing" if pred_val == 1 else "Safe"
        confidence = float(probs[pred_val]) * 100
    else:
        # Fallback heuristic if models are missing
        if len(detected_keywords) >= 3 or any(u['risk_level'] == "High" for u in analyzed_urls):
            prediction = "Phishing"
            confidence = 85.0
        else:
            prediction = "Safe"
            confidence = 90.0
            
    # 4. Threat Score Calculation (0-100)
    # Rules-based additive + ML weighted
    score = 0
    explainable_ai = []
    
    # Keyword weight
    kw_score = min(len(detected_keywords) * 10, 30)
    score += kw_score
    if len(detected_keywords) > 0:
        explainable_ai.append(f"Urgency/suspicious keywords found: {', '.join(detected_keywords)} (+{kw_score} pts)")
        
    # URL weight
    high_risk_urls = [u for u in analyzed_urls if u['risk_level'] == "High"]
    if len(urls) > 0:
        url_score = min(len(urls) * 5, 20)
        score += url_score
        explainable_ai.append(f"Extracted {len(urls)} link(s) (+{url_score} pts)")
        
    if len(high_risk_urls) > 0:
        score += 20
        explainable_ai.append("Suspicious URL patterns or domains detected (+20 pts)")
        
    # Model influence
    if prediction == "Phishing":
        ml_weight = int(confidence * 0.3)
        score += ml_weight
        explainable_ai.append(f"ML Classifier flags text as Phishing with {confidence:.1f}% confidence (+{ml_weight} pts)")
    else:
        score -= 10
        explainable_ai.append(f"ML Classifier flags text as Safe with {confidence:.1f}% confidence (-10 pts)")
        
    # Clip between 0 and 100
    score = max(0, min(100, score))
    
    # Risk Level mapping
    if score < 30:
        risk_level = "Low"
    elif score < 60:
        risk_level = "Medium"
    elif score < 85:
        risk_level = "High"
    else:
        risk_level = "Critical"
        
    # Security Recommendations
    recommendations = []
    if prediction == "Phishing" or score >= 30:
        recommendations = [
            "Do not click on any links or download attachments in this email.",
            "Verify the sender's identity through an alternative, trusted channel.",
            "Avoid entering passwords, financial data, or account details on linked sites.",
            "Report this email to your organization's IT security team or security dashboard."
        ]
    else:
        recommendations = [
            "This email appears safe, but always practice caution when sharing credentials.",
            "Ensure the sender email matches the domain name exactly."
        ]
        
    return {
        "prediction": prediction,
        "confidence": round(confidence, 2),
        "threat_score": score,
        "risk_level": risk_level,
        "detected_keywords": detected_keywords,
        "analyzed_urls": analyzed_urls,
        "explainable_ai": explainable_ai,
        "recommendations": recommendations,
        "timestamp": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    }

@app.get("/api/metrics")
def get_metrics():
    # Serve pre-calculated training stats
    if os.path.exists('metrics.json'):
        with open('metrics.json', 'r') as f:
            return json.load(f)
    return {"error": "Metrics files not found. Run model training first."}

@app.post("/api/report")
def generate_pdf_report(payload: dict):
    # Generates a professional cybersecurity threat analysis PDF report
    prediction = payload.get("prediction", "N/A")
    confidence = payload.get("confidence", 0.0)
    threat_score = payload.get("threat_score", 0)
    risk_level = payload.get("risk_level", "N/A")
    keywords = payload.get("detected_keywords", [])
    urls = payload.get("analyzed_urls", [])
    recommendations = payload.get("recommendations", [])
    timestamp = payload.get("timestamp", datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"))
    email_text = payload.get("text", "")

    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer, 
        pagesize=letter,
        rightMargin=40, leftMargin=40, topMargin=40, bottomMargin=40
    )
    
    styles = getSampleStyleSheet()
    
    # Custom Palette
    primary_color = colors.HexColor("#0f172a") # Slate 900
    accent_color = colors.HexColor("#3b82f6")  # Blue 500
    danger_color = colors.HexColor("#ef4444")  # Red 500
    safe_color = colors.HexColor("#10b981")    # Emerald 500
    
    # Custom typography style wrappers
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=24,
        textColor=primary_color,
        spaceAfter=15
    )
    
    section_title = ParagraphStyle(
        'SectionTitle',
        parent=styles['Heading2'],
        fontName='Helvetica-Bold',
        fontSize=14,
        textColor=accent_color,
        spaceBefore=12,
        spaceAfter=8
    )

    body_style = ParagraphStyle(
        'Body',
        parent=styles['BodyText'],
        fontSize=10,
        leading=14,
        textColor=colors.HexColor("#334155")
    )
    
    story = []
    
    # Document Header
    story.append(Paragraph("MailShield Security Analysis Report", title_style))
    story.append(Paragraph(f"<b>Generated On:</b> {timestamp}", body_style))
    story.append(Spacer(1, 15))
    
    # Main Metrics Grid
    status_color = danger_color if prediction == "Phishing" else safe_color
    metrics_data = [
        [Paragraph("<b>Security Assessment:</b>", body_style), Paragraph(f"<font color='{status_color.hexval()}'><b>{prediction}</b></font>", body_style)],
        [Paragraph("<b>Detection Confidence:</b>", body_style), Paragraph(f"{confidence:.2f}%", body_style)],
        [Paragraph("<b>Threat Score:</b>", body_style), Paragraph(f"{threat_score}/100 ({risk_level} Risk)", body_style)]
    ]
    
    t_metrics = Table(metrics_data, colWidths=[200, 300])
    t_metrics.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#f8fafc")),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#e2e8f0")),
        ('PADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(t_metrics)
    story.append(Spacer(1, 15))
    
    # Clean Email text snippet (up to 300 characters)
    story.append(Paragraph("Analyzed Email Text Sample", section_title))
    snippet = email_text[:350] + "..." if len(email_text) > 350 else email_text
    story.append(Paragraph(f"<i>\"{snippet}\"</i>", body_style))
    story.append(Spacer(1, 15))
    
    # Indicators Found
    story.append(Paragraph("Security Threats & Indicators", section_title))
    indicator_texts = []
    if keywords:
        indicator_texts.append(f"<b>Suspicious Keywords Found:</b> {', '.join(keywords)}")
    if urls:
        indicator_texts.append(f"<b>Links Extracted:</b> {len(urls)} link(s) detected.")
        for u in urls:
            status = "Suspicious" if u['risk_level'] == "High" else "Safe"
            indicator_texts.append(f"- <code>{u['url']}</code> ({status})")
            for find in u.get('findings', []):
                indicator_texts.append(f"  * {find}")
                
    if not indicator_texts:
        indicator_texts.append("No immediate indicator risk signs detected.")
        
    for ind in indicator_texts:
        story.append(Paragraph(ind, body_style))
        story.append(Spacer(1, 4))
    story.append(Spacer(1, 15))
    
    # Security Guidelines/Recommendations
    story.append(Paragraph("Incident Recommendations & Action Items", section_title))
    for rec in recommendations:
        story.append(Paragraph(f"• {rec}", body_style))
        story.append(Spacer(1, 4))
        
    # Build Document
    doc.build(story)
    buffer.seek(0)
    
    return StreamingResponse(
        buffer, 
        media_type="application/pdf", 
        headers={"Content-Disposition": "attachment; filename=MailShield_Threat_Report.pdf"}
    )
