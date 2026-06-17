import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, ShieldCheck, AlertOctagon, Link2, Key, HelpCircle, 
  BarChart3, RefreshCw, Download, AlertTriangle, FileText, Activity 
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell 
} from 'recharts';

function App() {
  const [emailText, setEmailText] = useState('');
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [error, setError] = useState('');

  // Fetch model metrics on mount
  useEffect(() => {
    fetchMetrics();
  }, []);

  const fetchMetrics = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/metrics');
      if (res.ok) {
        const data = await res.json();
        setMetrics(data);
      }
    } catch (err) {
      console.error("Failed to load ML metrics", err);
    }
  };

  const handleAnalyze = async () => {
    if (!emailText.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('http://localhost:8000/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: emailText })
      });
      if (!res.ok) {
        throw new Error('Analysis failed');
      }
      const data = await res.json();
      setAnalysis(data);
    } catch (err) {
      setError('Failed to analyze email content. Is the backend server running?');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!analysis) return;
    try {
      const res = await fetch('http://localhost:8000/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...analysis, text: emailText })
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'MailShield_Threat_Report.pdf';
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } catch (err) {
      console.error("Failed to download PDF report", err);
    }
  };

  // Format model data for Recharts comparison
  const comparisonData = metrics ? Object.keys(metrics).map(name => ({
    name,
    Accuracy: Math.round(metrics[name].accuracy * 100),
    Precision: Math.round(metrics[name].precision * 100),
    Recall: Math.round(metrics[name].recall * 100),
    F1: Math.round(metrics[name].f1 * 100)
  })) : [];

  // Colors for risk indicator levels
  const getRiskColor = (level) => {
    switch (level?.toLowerCase()) {
      case 'low': return 'text-emerald-400 bg-emerald-950/40 border-emerald-800';
      case 'medium': return 'text-yellow-400 bg-yellow-950/40 border-yellow-800';
      case 'high': return 'text-orange-400 bg-orange-950/40 border-orange-800';
      case 'critical': return 'text-red-400 bg-red-950/40 border-red-800';
      default: return 'text-slate-400 bg-slate-900 border-slate-700';
    }
  };

  return (
    <div className="min-h-screen bg-[#080d1a] text-slate-100 flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      {/* Header */}
      <header className="border-b border-slate-800 bg-[#0c1329]/90 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-600/10 border border-blue-500/30 rounded-xl text-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.1)]">
              <ShieldAlert className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                MailShield <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400 border border-blue-500/20">V1.0</span>
              </h1>
              <p className="text-xs text-slate-400">Intelligent Phishing & Threat Intelligence Platform</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={fetchMetrics} 
              className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition border border-transparent hover:border-slate-700"
              title="Refresh Model Data"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
            <span className="text-xs px-3 py-1.5 rounded-md bg-red-500/10 border border-red-500/20 text-red-400 font-medium tracking-wide">
              SECURITY ANALYST MODE
            </span>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Side: Input & Analysis Panel */}
        <section className="lg:col-span-7 flex flex-col gap-6">
          <div className="bg-[#0c1329] border border-slate-800/80 rounded-2xl p-6 shadow-xl relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-blue-500 to-transparent"></div>
            
            <h2 className="text-lg font-bold text-white mb-2 flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-500" />
              Email Payload Entry
            </h2>
            <p className="text-sm text-slate-400 mb-4">Paste the raw email header and body copy below for indicators analysis and classification.</p>
            
            <textarea
              value={emailText}
              onChange={(e) => setEmailText(e.target.value)}
              placeholder="Paste email content here (e.g., 'Urgent: Please verify your bank account details or update your password immediately...')"
              className="w-full h-64 bg-[#080d1a] border border-slate-800 rounded-xl p-4 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all font-mono text-sm leading-relaxed resize-none"
            />
            
            <div className="mt-4 flex items-center justify-between gap-4">
              <span className="text-xs text-slate-500 font-mono">
                {emailText.length} characters
              </span>
              <button
                onClick={handleAnalyze}
                disabled={loading || !emailText.trim()}
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:border-slate-800 hover:shadow-[0_0_20px_rgba(59,130,246,0.3)] transition-all font-semibold rounded-xl text-sm text-white flex items-center gap-2 border border-blue-500/30"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Analyzing...
                  </>
                ) : (
                  <>
                    <Activity className="w-4 h-4" /> Run Inspection
                  </>
                )}
              </button>
            </div>
            
            {error && (
              <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Detailed Indicator Insights */}
          {analysis && (
            <div className="bg-[#0c1329] border border-slate-800/80 rounded-2xl p-6 shadow-xl flex flex-col gap-6">
              <h2 className="text-lg font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
                <AlertOctagon className="w-5 h-5 text-amber-500" />
                Threat Indicator Insights
              </h2>

              {/* Keyword Indicators */}
              <div>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-blue-400" />
                  Key Phrase Flags
                </h3>
                {analysis.detected_keywords.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {analysis.detected_keywords.map((kw, idx) => (
                      <span key={idx} className="px-3 py-1 text-xs rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 font-semibold font-mono">
                        {kw}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 italic">No suspicious key phrases or urgency markers detected.</p>
                )}
              </div>

              {/* URL Intelligence */}
              <div>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-blue-400" />
                  URL Intelligence Findings
                </h3>
                {analysis.analyzed_urls.length > 0 ? (
                  <div className="flex flex-col gap-3">
                    {analysis.analyzed_urls.map((urlObj, idx) => (
                      <div key={idx} className="p-3 bg-[#080d1a] border border-slate-800/60 rounded-xl flex flex-col gap-2">
                        <div className="flex items-start justify-between gap-3">
                          <span className="text-xs font-mono text-slate-300 break-all select-all">{urlObj.url}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 ${urlObj.risk_level === 'High' ? 'text-red-400 bg-red-950/30 border-red-800' : 'text-emerald-400 bg-emerald-950/30 border-emerald-800'}`}>
                            {urlObj.risk_level} Risk
                          </span>
                        </div>
                        {urlObj.findings.map((f, fIdx) => (
                          <div key={fIdx} className="text-xs text-red-400 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0"></span>
                            <span>{f}</span>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 italic">No hyperlinked URLs extracted from email text body.</p>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Right Side: Threat Status & Model Metrics */}
        <section className="lg:col-span-5 flex flex-col gap-6">
          
          {/* Active Inspection Outcome */}
          {analysis ? (
            <div className="bg-[#0c1329] border border-slate-800/80 rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col gap-6">
              
              {/* Dynamic Status Banner */}
              <div className={`p-4 rounded-xl border flex items-center gap-4 ${analysis.prediction === 'Phishing' ? 'bg-red-500/10 border-red-500/30' : 'bg-emerald-500/10 border-emerald-500/30'}`}>
                {analysis.prediction === 'Phishing' ? (
                  <div className="p-2 bg-red-500/20 border border-red-500/40 rounded-lg text-red-500">
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                ) : (
                  <div className="p-2 bg-emerald-500/20 border border-emerald-500/40 rounded-lg text-emerald-500">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                )}
                <div>
                  <h3 className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Classification Results</h3>
                  <p className={`text-xl font-bold ${analysis.prediction === 'Phishing' ? 'text-red-400' : 'text-emerald-400'}`}>
                    {analysis.prediction} Detected
                  </p>
                </div>
              </div>

              {/* Score Indicator & Level */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-[#080d1a] border border-slate-800/60 rounded-xl p-4 flex flex-col justify-center items-center text-center">
                  <span className="text-xs text-slate-400 mb-1">Threat Score</span>
                  <span className="text-3xl font-extrabold text-white font-mono">{analysis.threat_score}</span>
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider">Scale 0 - 100</span>
                </div>
                <div className="bg-[#080d1a] border border-slate-800/60 rounded-xl p-4 flex flex-col justify-center items-center text-center">
                  <span className="text-xs text-slate-400 mb-1">Risk Assessment</span>
                  <span className={`text-lg font-bold px-3 py-1 rounded-full border ${getRiskColor(analysis.risk_level)}`}>
                    {analysis.risk_level}
                  </span>
                  <span className="text-[10px] text-slate-500 mt-2">confidence: {analysis.confidence}%</span>
                </div>
              </div>

              {/* Explainable AI */}
              <div>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-blue-400" />
                  Explainable AI Logic Path
                </h3>
                <div className="bg-[#080d1a] border border-slate-800/60 rounded-xl p-4 flex flex-col gap-2.5">
                  {analysis.explainable_ai.map((reason, idx) => (
                    <div key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                      <span className="text-blue-500 mt-0.5">➔</span>
                      <span>{reason}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Security Recommendations */}
              <div>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  Incident Recommendations
                </h3>
                <div className="flex flex-col gap-2">
                  {analysis.recommendations.map((rec, idx) => (
                    <div key={idx} className="p-2.5 bg-[#080d1a] border border-slate-800/60 rounded-xl text-xs text-slate-300">
                      {rec}
                    </div>
                  ))}
                </div>
              </div>

              {/* PDF Download Button */}
              <button
                onClick={handleDownloadPDF}
                className="w-full py-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-slate-600 rounded-xl text-sm font-semibold text-white transition-all flex items-center justify-center gap-2 shadow-lg"
              >
                <Download className="w-4 h-4" /> Download PDF Threat Report
              </button>

            </div>
          ) : (
            <div className="bg-[#0c1329] border border-slate-800/80 rounded-2xl p-6 shadow-xl text-center py-12 flex flex-col items-center justify-center border-dashed">
              <ShieldAlert className="w-12 h-12 text-slate-600 mb-3" />
              <p className="text-slate-400 text-sm max-w-xs leading-relaxed">
                Provide payload content in the entry window and tap "Run Inspection" to view telemetry metrics here.
              </p>
            </div>
          )}

          {/* Model Metrics Dashboard & Comparison */}
          {metrics && (
            <div className="bg-[#0c1329] border border-slate-800/80 rounded-2xl p-6 shadow-xl flex flex-col gap-6">
              <div>
                <h2 className="text-lg font-bold text-white mb-2 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-blue-500" />
                  Model Evaluation Matrix
                </h2>
                <p className="text-xs text-slate-400">Comparing Naive Bayes, Logistic Regression, and the active Random Forest classifier.</p>
              </div>

              {/* RF active details */}
              <div className="grid grid-cols-4 gap-2 bg-[#080d1a] border border-slate-800/60 rounded-xl p-3 text-center">
                <div>
                  <div className="text-[10px] text-slate-500 uppercase">Accuracy</div>
                  <div className="text-sm font-bold text-white">{(metrics['Random Forest'].accuracy * 100).toFixed(0)}%</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase">Precision</div>
                  <div className="text-sm font-bold text-white">{(metrics['Random Forest'].precision * 100).toFixed(0)}%</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase">Recall</div>
                  <div className="text-sm font-bold text-white">{(metrics['Random Forest'].recall * 100).toFixed(0)}%</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase">F1 Score</div>
                  <div className="text-sm font-bold text-white">{(metrics['Random Forest'].f1 * 100).toFixed(0)}%</div>
                </div>
              </div>

              {/* Multi-Model Comparison Chart */}
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} domain={[0, 100]} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }} />
                    <Legend wrapperStyle={{ fontSize: '10px' }} />
                    <Bar dataKey="Accuracy" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="F1" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Confusion Matrix Visualization */}
              <div>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Confusion Matrix (Random Forest)</h3>
                <div className="grid grid-cols-2 gap-3 font-mono text-center">
                  <div className="p-3 bg-[#080d1a] border border-slate-800/60 rounded-xl">
                    <span className="text-[10px] text-emerald-400 block font-semibold mb-1">True Negative</span>
                    <span className="text-lg font-bold text-slate-200">{metrics['Random Forest'].confusion_matrix.tn}</span>
                  </div>
                  <div className="p-3 bg-[#080d1a] border border-slate-800/60 rounded-xl">
                    <span className="text-[10px] text-red-400 block font-semibold mb-1">False Positive</span>
                    <span className="text-lg font-bold text-slate-200">{metrics['Random Forest'].confusion_matrix.fp}</span>
                  </div>
                  <div className="p-3 bg-[#080d1a] border border-slate-800/60 rounded-xl">
                    <span className="text-[10px] text-red-400 block font-semibold mb-1">False Negative</span>
                    <span className="text-lg font-bold text-slate-200">{metrics['Random Forest'].confusion_matrix.fn}</span>
                  </div>
                  <div className="p-3 bg-[#080d1a] border border-slate-800/60 rounded-xl">
                    <span className="text-[10px] text-emerald-400 block font-semibold mb-1">True Positive</span>
                    <span className="text-lg font-bold text-slate-200">{metrics['Random Forest'].confusion_matrix.tp}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-[#060a14] py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} MailShield. Defensive sandbox educational platform.</p>
          <div className="flex gap-4">
            <a href="#" className="hover:text-slate-300">Terms of Safe Use</a>
            <a href="#" className="hover:text-slate-300">Privacy Policy</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
