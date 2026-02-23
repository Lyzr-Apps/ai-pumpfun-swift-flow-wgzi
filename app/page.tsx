'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { copyToClipboard } from '@/lib/clipboard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Progress } from '@/components/ui/progress'
import {
  Shield, Search, Trophy, Clock, Home, ChevronDown, ChevronUp, Check, X,
  Loader2, AlertTriangle, TrendingUp, Activity, Zap, Copy, Eye, Users,
  Award, Target, Menu, ChevronRight, Star, Lock, Unlock
} from 'lucide-react'

// --- Constants ---
const COORDINATOR_AGENT_ID = '699c37ff889152efca468d43'
const GAMIFICATION_AGENT_ID = '699c37ffdd37e749f182945a'

const LS_ANALYSES = 'pumpguard_analyses'
const LS_USERNAME = 'pumpguard_username'
const LS_STATS = 'pumpguard_stats'

// --- Interfaces ---
interface TokenAnalysis {
  token_name?: string
  contract_address?: string
  overall_risk_score?: number
  risk_verdict?: string
  scam_score?: number
  sentiment_score?: number
  trade_risk_score?: number
  liquidity_locked?: string
  creator_wallet_clean?: string
  honeypot_status?: string
  mint_authority_revoked?: string
  rug_pull_risk_level?: string
  community_sentiment?: string
  hype_authenticity_score?: number
  bot_activity?: string
  social_red_flags?: string
  max_recommended_buy?: string
  suggested_stop_loss?: string
  take_profit_targets?: string
  position_size_advice?: string
  actionable_summary?: string
}

interface GamificationData {
  username?: string
  safety_score?: number
  total_scans?: number
  rugs_dodged?: number
  safety_streak_days?: number
  rank?: number
  achievement_points?: number
  new_achievements?: string
  all_achievements?: string
  locked_achievements?: string
  leaderboard_position?: string
  profile_title?: string
  encouragement_message?: string
  next_milestone?: string
}

interface StoredAnalysis extends TokenAnalysis {
  date: string
  id: string
}

interface UserStats {
  totalScans: number
  rugsDodged: number
  safetyStreak: number
}

// --- Mock Data ---
const TRENDING_TOKENS = [
  { name: 'BONK', ticker: '$BONK', risk: 25, age: '45d', volume: '$2.1M' },
  { name: 'WIF', ticker: '$WIF', risk: 32, age: '30d', volume: '$5.4M' },
  { name: 'POPCAT', ticker: '$POPCAT', risk: 18, age: '60d', volume: '$1.8M' },
  { name: 'MYRO', ticker: '$MYRO', risk: 55, age: '15d', volume: '$800K' },
  { name: 'BOME', ticker: '$BOME', risk: 42, age: '20d', volume: '$3.2M' },
  { name: 'SLERF', ticker: '$SLERF', risk: 78, age: '5d', volume: '$600K' },
  { name: 'MEW', ticker: '$MEW', risk: 35, age: '25d', volume: '$1.5M' },
  { name: 'TREMP', ticker: '$TREMP', risk: 88, age: '3d', volume: '$200K' },
]

const MOCK_LEADERBOARD = [
  { rank: 1, name: 'CryptoSheriff', safetyScore: 98, scans: 342, badges: 12, streak: 45 },
  { rank: 2, name: 'RugHunter', safetyScore: 95, scans: 287, badges: 10, streak: 38 },
  { rank: 3, name: 'DegenGuard', safetyScore: 92, scans: 256, badges: 9, streak: 31 },
  { rank: 4, name: 'SafeTrader99', safetyScore: 89, scans: 198, badges: 8, streak: 27 },
  { rank: 5, name: 'WhaleSafe', safetyScore: 86, scans: 176, badges: 7, streak: 22 },
  { rank: 6, name: 'TokenScout', safetyScore: 83, scans: 154, badges: 6, streak: 19 },
  { rank: 7, name: 'PumpPatrol', safetyScore: 80, scans: 132, badges: 5, streak: 15 },
  { rank: 8, name: 'ChainWatcher', safetyScore: 77, scans: 110, badges: 4, streak: 12 },
]

const SAMPLE_ANALYSIS: TokenAnalysis = {
  token_name: 'BONK',
  contract_address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  overall_risk_score: 28,
  risk_verdict: 'SAFE',
  scam_score: 15,
  sentiment_score: 82,
  trade_risk_score: 25,
  liquidity_locked: 'Yes - 85% locked for 12 months',
  creator_wallet_clean: 'Clean - No suspicious activity detected',
  honeypot_status: 'No honeypot detected',
  mint_authority_revoked: 'Revoked',
  rug_pull_risk_level: 'Low',
  community_sentiment: 'Strongly positive with organic growth',
  hype_authenticity_score: 78,
  bot_activity: 'Low - 5% estimated bot activity',
  social_red_flags: 'None detected',
  max_recommended_buy: '$500 - $2,000',
  suggested_stop_loss: '-15% from entry',
  take_profit_targets: '+30%, +60%, +100%',
  position_size_advice: '2-5% of portfolio',
  actionable_summary: '**BONK** appears to be a relatively safe token with strong community backing. Liquidity is locked, mint authority is revoked, and no honeypot mechanisms were detected. The community sentiment is organically positive with minimal bot activity. Consider a moderate position with defined stop-losses.',
}

// --- Utility Functions ---
function safeParseResult(result: any): any {
  if (!result) return {}
  if (typeof result === 'object' && !Array.isArray(result)) {
    if (result.overall_risk_score !== undefined || result.token_name !== undefined ||
        result.safety_score !== undefined || result.username !== undefined) {
      return result
    }
    if (result.result && typeof result.result === 'object') {
      return safeParseResult(result.result)
    }
    if (result.response?.result && typeof result.response.result === 'object') {
      return safeParseResult(result.response.result)
    }
  }
  if (typeof result === 'string') {
    try {
      const parsed = JSON.parse(result)
      return safeParseResult(parsed)
    } catch {
      return {}
    }
  }
  return result
}

function getRiskColor(score: number): string {
  if (score <= 30) return '#00ff88'
  if (score <= 60) return '#ffff00'
  if (score <= 80) return '#ff8800'
  return '#ff0044'
}

function getVerdictStyle(verdict: string): string {
  const v = (verdict ?? '').toUpperCase()
  if (v.includes('SAFE') && !v.includes('DANGER')) return 'bg-green-500/20 text-green-400 border-green-500/30'
  if (v.includes('CAUTION')) return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
  if (v.includes('EXTREME')) return 'bg-red-700/20 text-red-400 border-red-500/30'
  if (v.includes('DANGER')) return 'bg-red-500/20 text-red-400 border-red-500/30'
  return 'bg-muted text-muted-foreground border-border'
}

function parseAchievements(str: string): string[] {
  if (!str) return []
  try {
    const parsed = JSON.parse(str)
    if (Array.isArray(parsed)) return parsed
  } catch { /* not JSON */ }
  return str.split(/[,|;]/).map(s => s.trim()).filter(Boolean)
}

function loadFromLS<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const stored = localStorage.getItem(key)
    if (!stored) return fallback
    return JSON.parse(stored) as T
  } catch {
    return fallback
  }
}

function saveToLS(key: string, value: any): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch { /* ignore */ }
}

// --- Markdown Renderer ---
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold text-foreground">{part}</strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// --- Inline Components ---

function RiskGauge({ score, size = 160 }: { score: number; size?: number }) {
  const radius = (size - 20) / 2
  const circumference = 2 * Math.PI * radius
  const progress = (score / 100) * circumference
  const color = getRiskColor(score)

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="hsl(260 20% 15%)" strokeWidth="8" />
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth="8"
          strokeDasharray={circumference} strokeDashoffset={circumference - progress}
          strokeLinecap="round" style={{ filter: `drop-shadow(0 0 6px ${color})`, transition: 'stroke-dashoffset 1s ease-out' }} />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-4xl font-bold font-mono" style={{ color, textShadow: `0 0 10px ${color}` }}>{score}</span>
        <span className="text-xs text-muted-foreground tracking-wider uppercase">Risk Score</span>
      </div>
    </div>
  )
}

function ScamFlag({ label, value }: { label: string; value: string }) {
  const v = (value ?? '').toLowerCase()
  const isPassing = v.includes('yes') || v.includes('clean') || v.includes('safe') || v.includes('revoked') || v.includes('locked') || v.includes('no honeypot') || v.includes('low') || v.includes('none')
  return (
    <div className="flex items-center gap-2 py-1.5">
      {isPassing ? (
        <Check className="w-4 h-4 text-green-400 flex-shrink-0" style={{ filter: 'drop-shadow(0 0 4px #00ff88)' }} />
      ) : (
        <X className="w-4 h-4 text-red-400 flex-shrink-0" style={{ filter: 'drop-shadow(0 0 4px #ff0044)' }} />
      )}
      <span className="text-sm flex-1">{label}</span>
      <span className={`text-xs ml-auto font-mono max-w-[180px] truncate ${isPassing ? 'text-green-400' : 'text-red-400'}`}>{value || 'Unknown'}</span>
    </div>
  )
}

function NeonStatCard({ title, value, icon, color = 'cyan' }: { title: string; value: string | number; icon: React.ReactNode; color?: string }) {
  const glowMap: Record<string, string> = {
    cyan: 'shadow-[0_0_15px_rgba(0,255,255,0.15)] border-cyan-500/30',
    magenta: 'shadow-[0_0_15px_rgba(255,0,255,0.15)] border-pink-500/30',
    yellow: 'shadow-[0_0_15px_rgba(255,255,0,0.15)] border-yellow-500/30',
    green: 'shadow-[0_0_15px_rgba(0,255,136,0.15)] border-green-500/30',
  }
  return (
    <Card className={`backdrop-blur-[12px] bg-white/[0.05] border border-white/10 ${glowMap[color] ?? glowMap.cyan} transition-all duration-300 hover:shadow-[0_0_25px_rgba(0,255,255,0.25)]`}>
      <CardContent className="p-4 flex items-center gap-3">
        <div className="p-2 rounded bg-white/[0.05]">{icon}</div>
        <div>
          <p className="text-xs text-muted-foreground tracking-wide uppercase">{title}</p>
          <p className="text-xl font-bold font-mono">{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function GlassCard({ children, className = '', glow = 'cyan' }: { children: React.ReactNode; className?: string; glow?: string }) {
  const glowMap: Record<string, string> = {
    cyan: 'shadow-[0_0_15px_rgba(0,255,255,0.1)]',
    magenta: 'shadow-[0_0_15px_rgba(255,0,255,0.1)]',
    yellow: 'shadow-[0_0_15px_rgba(255,255,0,0.1)]',
    none: '',
  }
  return (
    <div className={`backdrop-blur-[12px] bg-white/[0.05] border border-white/10 rounded ${glowMap[glow] ?? ''} ${className}`}>
      {children}
    </div>
  )
}

function MiniRiskBar({ score }: { score: number }) {
  const color = getRiskColor(score)
  return (
    <div className="flex items-center gap-2">
      <div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${score}%`, background: color, boxShadow: `0 0 4px ${color}` }} />
      </div>
      <span className="text-xs font-mono" style={{ color }}>{score}</span>
    </div>
  )
}

// --- Screens ---

function DashboardScreen({ stats, analyses, sampleMode }: { stats: UserStats; analyses: StoredAnalysis[]; sampleMode: boolean }) {
  const displayStats = sampleMode ? { totalScans: 47, rugsDodged: 12, safetyStreak: 8 } : stats
  const recentAnalyses = sampleMode
    ? [{ ...SAMPLE_ANALYSIS, date: new Date().toISOString(), id: 'sample-1' } as StoredAnalysis]
    : (Array.isArray(analyses) ? analyses.slice(0, 5) : [])

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-wide mb-1" style={{ textShadow: '0 0 12px rgba(0,255,255,0.4)' }}>Dashboard</h2>
        <p className="text-sm text-muted-foreground">Your token safety command center</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <NeonStatCard title="Total Scans" value={displayStats.totalScans} icon={<Search className="w-5 h-5 text-cyan-400" />} color="cyan" />
        <NeonStatCard title="Rugs Dodged" value={displayStats.rugsDodged} icon={<Shield className="w-5 h-5 text-pink-400" />} color="magenta" />
        <NeonStatCard title="Safety Streak" value={`${displayStats.safetyStreak}d`} icon={<Zap className="w-5 h-5 text-yellow-400" />} color="yellow" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <GlassCard className="p-4" glow="cyan">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-cyan-400" />
            <h3 className="font-semibold tracking-wide text-sm">Trending Tokens</h3>
          </div>
          <ScrollArea className="h-[320px] pr-2">
            <div className="space-y-2">
              {TRENDING_TOKENS.map((token, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 rounded bg-white/[0.03] border border-white/5 hover:border-cyan-500/20 transition-all duration-200">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded bg-white/[0.08] flex items-center justify-center text-xs font-mono font-bold" style={{ color: getRiskColor(token.risk), textShadow: `0 0 6px ${getRiskColor(token.risk)}` }}>
                      {token.name.slice(0, 2)}
                    </div>
                    <div>
                      <p className="font-semibold text-sm">{token.name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{token.ticker}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-right">
                    <div>
                      <p className="text-xs text-muted-foreground">Vol</p>
                      <p className="text-xs font-mono">{token.volume}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Age</p>
                      <p className="text-xs font-mono">{token.age}</p>
                    </div>
                    <MiniRiskBar score={token.risk} />
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </GlassCard>

        <GlassCard className="p-4" glow="magenta">
          <div className="flex items-center gap-2 mb-3">
            <Clock className="w-4 h-4 text-pink-400" />
            <h3 className="font-semibold tracking-wide text-sm">Recent Analyses</h3>
          </div>
          <ScrollArea className="h-[320px] pr-2">
            {recentAnalyses.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center py-12">
                <Shield className="w-10 h-10 text-muted-foreground mb-3 opacity-40" />
                <p className="text-sm text-muted-foreground">No analyses yet</p>
                <p className="text-xs text-muted-foreground mt-1">Analyze a token to see results here</p>
              </div>
            ) : (
              <div className="space-y-2">
                {recentAnalyses.map((a, idx) => {
                  const score = a?.overall_risk_score ?? 0
                  const color = getRiskColor(score)
                  return (
                    <div key={a?.id ?? idx} className="p-3 rounded bg-white/[0.03] border border-white/5">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-sm">{a?.token_name ?? 'Unknown'}</span>
                        <Badge variant="outline" className={`text-xs ${getVerdictStyle(a?.risk_verdict ?? '')}`}>{a?.risk_verdict ?? 'N/A'}</Badge>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono text-muted-foreground truncate max-w-[160px]">{a?.contract_address ?? ''}</span>
                        <span className="text-sm font-bold font-mono" style={{ color, textShadow: `0 0 6px ${color}` }}>{score}</span>
                      </div>
                      {a?.date && <p className="text-xs text-muted-foreground mt-1">{new Date(a.date).toLocaleDateString()}</p>}
                    </div>
                  )
                })}
              </div>
            )}
          </ScrollArea>
        </GlassCard>
      </div>

      <GlassCard className="p-4 border-yellow-500/20" glow="yellow">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-yellow-400 animate-pulse" />
          <span className="text-sm font-semibold text-yellow-400 tracking-wide">Scam Alert Zone</span>
        </div>
        <p className="text-xs text-muted-foreground mt-1">Always verify contract addresses on-chain. Never invest more than you can afford to lose. PumpGuard AI provides analysis, not financial advice.</p>
      </GlassCard>
    </div>
  )
}

function TokenAnalyzerScreen({
  onAnalysisComplete,
  sampleMode,
  setActiveAgent,
}: {
  onAnalysisComplete: (analysis: StoredAnalysis) => void
  sampleMode: boolean
  setActiveAgent: (id: string | null) => void
}) {
  const [tokenAddress, setTokenAddress] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [analysisResult, setAnalysisResult] = useState<TokenAnalysis | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (sampleMode && !analysisResult) {
      setTokenAddress('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263')
      setAnalysisResult(SAMPLE_ANALYSIS)
    }
  }, [sampleMode, analysisResult])

  const handleAnalyze = async () => {
    if (!tokenAddress.trim()) return
    setLoading(true)
    setError('')
    setAnalysisResult(null)
    setActiveAgent(COORDINATOR_AGENT_ID)

    try {
      const result = await callAIAgent(
        `Analyze this pump.fun token: ${tokenAddress.trim()}. Provide a comprehensive safety report.`,
        COORDINATOR_AGENT_ID
      )
      setActiveAgent(null)

      if (result.success && result?.response?.status === 'success') {
        const data = safeParseResult(result?.response?.result) as TokenAnalysis
        setAnalysisResult(data)
        const stored: StoredAnalysis = {
          ...data,
          date: new Date().toISOString(),
          id: `analysis-${Date.now()}`,
        }
        onAnalysisComplete(stored)
      } else {
        const msg = result?.response?.message ?? result?.error ?? 'Analysis failed. Please try again.'
        setError(typeof msg === 'string' ? msg : 'Analysis failed.')
      }
    } catch (err: any) {
      setError(err?.message ?? 'Network error. Please try again.')
      setActiveAgent(null)
    } finally {
      setLoading(false)
    }
  }

  const handleCopy = async (text: string) => {
    await copyToClipboard(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const data = analysisResult

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-wide mb-1" style={{ textShadow: '0 0 12px rgba(0,255,255,0.4)' }}>Token Analyzer</h2>
        <p className="text-sm text-muted-foreground">Paste a contract address to get a comprehensive safety report</p>
      </div>

      <GlassCard className="p-5" glow="cyan">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Input
              placeholder="Enter contract address (e.g., DezXAZ8z7Pnr...)"
              value={tokenAddress}
              onChange={(e) => setTokenAddress(e.target.value)}
              className="bg-white/[0.05] border-white/10 font-mono text-sm h-11 pr-10"
              onKeyDown={(e) => { if (e.key === 'Enter') handleAnalyze() }}
            />
            <button
              onClick={async () => {
                try {
                  if (typeof navigator !== 'undefined' && navigator?.clipboard?.readText) {
                    const t = await navigator.clipboard.readText()
                    setTokenAddress(t)
                  }
                } catch { /* clipboard not available */ }
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground transition-colors"
              title="Paste from clipboard"
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>
          <Button
            onClick={handleAnalyze}
            disabled={loading || !tokenAddress.trim()}
            className="h-11 px-8 bg-cyan-500 hover:bg-cyan-400 text-black font-bold tracking-wide transition-all duration-300"
            style={{ boxShadow: '0 0 20px rgba(0,255,255,0.3)' }}
          >
            {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Analyzing...</> : <><Shield className="w-4 h-4 mr-2" /> Analyze Token</>}
          </Button>
        </div>
      </GlassCard>

      {error && (
        <div className="p-4 rounded bg-red-500/10 border border-red-500/30 flex items-center gap-2">
          <X className="w-4 h-4 text-red-400 flex-shrink-0" />
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <GlassCard key={i} className="p-6 border-cyan-500/10 animate-pulse">
              <Skeleton className="h-4 w-1/3 mb-4 bg-white/[0.08]" />
              <Skeleton className="h-20 w-full mb-3 bg-white/[0.05]" />
              <Skeleton className="h-3 w-2/3 bg-white/[0.05]" />
            </GlassCard>
          ))}
        </div>
      )}

      {data && !loading && (
        <div className="space-y-4">
          {data.actionable_summary && (
            <GlassCard className="p-5 border-cyan-500/20" glow="cyan">
              <div className="flex items-start gap-3">
                <Eye className="w-5 h-5 text-cyan-400 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <h3 className="font-semibold text-sm tracking-wide mb-2 text-cyan-400">Actionable Summary</h3>
                  {renderMarkdown(data.actionable_summary)}
                </div>
              </div>
            </GlassCard>
          )}

          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-lg font-bold">{data.token_name ?? 'Unknown Token'}</span>
            {data.risk_verdict && (
              <Badge variant="outline" className={`${getVerdictStyle(data.risk_verdict)} text-sm px-3`}>{data.risk_verdict}</Badge>
            )}
            {data.contract_address && (
              <button onClick={() => handleCopy(data.contract_address ?? '')} className="flex items-center gap-1 text-xs font-mono text-muted-foreground hover:text-foreground transition-colors">
                <span className="truncate max-w-[200px]">{data.contract_address}</span>
                {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <GlassCard className="p-5" glow="cyan">
              <h3 className="font-semibold text-sm tracking-wide mb-4 flex items-center gap-2">
                <Target className="w-4 h-4 text-cyan-400" /> Risk Assessment
              </h3>
              <div className="flex flex-col items-center">
                <RiskGauge score={data.overall_risk_score ?? 0} />
                <div className="grid grid-cols-3 gap-4 mt-4 w-full">
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground">Scam</p>
                    <p className="text-sm font-bold font-mono" style={{ color: getRiskColor(data.scam_score ?? 0) }}>{data.scam_score ?? 0}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground">Sentiment</p>
                    <p className="text-sm font-bold font-mono" style={{ color: getRiskColor(100 - (data.sentiment_score ?? 50)) }}>{data.sentiment_score ?? 0}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground">Trade Risk</p>
                    <p className="text-sm font-bold font-mono" style={{ color: getRiskColor(data.trade_risk_score ?? 0) }}>{data.trade_risk_score ?? 0}</p>
                  </div>
                </div>
              </div>
            </GlassCard>

            <GlassCard className="p-5" glow="magenta">
              <h3 className="font-semibold text-sm tracking-wide mb-4 flex items-center gap-2">
                <Shield className="w-4 h-4 text-pink-400" /> Scam Flags
              </h3>
              <div className="space-y-0.5">
                <ScamFlag label="Liquidity Locked" value={data.liquidity_locked ?? ''} />
                <ScamFlag label="Creator Wallet" value={data.creator_wallet_clean ?? ''} />
                <ScamFlag label="Honeypot Status" value={data.honeypot_status ?? ''} />
                <ScamFlag label="Mint Authority" value={data.mint_authority_revoked ?? ''} />
                <ScamFlag label="Rug Pull Risk" value={data.rug_pull_risk_level ?? ''} />
              </div>
            </GlassCard>

            <GlassCard className="p-5" glow="yellow">
              <h3 className="font-semibold text-sm tracking-wide mb-4 flex items-center gap-2">
                <Activity className="w-4 h-4 text-yellow-400" /> Sentiment Analysis
              </h3>
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-xs text-muted-foreground">Hype Authenticity</span>
                    <span className="text-xs font-mono" style={{ color: getRiskColor(100 - (data.hype_authenticity_score ?? 0)) }}>{data.hype_authenticity_score ?? 0}%</span>
                  </div>
                  <Progress value={data.hype_authenticity_score ?? 0} className="h-2" />
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-xs text-muted-foreground">Community</span>
                    <span className="text-xs font-mono text-right max-w-[200px] truncate">{data.community_sentiment ?? 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-xs text-muted-foreground">Bot Activity</span>
                    <span className="text-xs font-mono text-right max-w-[200px] truncate">{data.bot_activity ?? 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-xs text-muted-foreground">Red Flags</span>
                    <span className="text-xs font-mono text-right max-w-[200px] truncate">{data.social_red_flags ?? 'None'}</span>
                  </div>
                </div>
              </div>
            </GlassCard>

            <GlassCard className="p-5" glow="cyan">
              <h3 className="font-semibold text-sm tracking-wide mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-cyan-400" /> Trade Recommendations
              </h3>
              <div className="space-y-3">
                <div className="p-2.5 rounded bg-white/[0.03]">
                  <p className="text-xs text-muted-foreground mb-0.5">Max Recommended Buy</p>
                  <p className="text-sm font-mono">{data.max_recommended_buy ?? 'N/A'}</p>
                </div>
                <div className="p-2.5 rounded bg-white/[0.03]">
                  <p className="text-xs text-muted-foreground mb-0.5">Stop Loss</p>
                  <p className="text-sm font-mono">{data.suggested_stop_loss ?? 'N/A'}</p>
                </div>
                <div className="p-2.5 rounded bg-white/[0.03]">
                  <p className="text-xs text-muted-foreground mb-0.5">Take Profit Targets</p>
                  <p className="text-sm font-mono">{data.take_profit_targets ?? 'N/A'}</p>
                </div>
                <div className="p-2.5 rounded bg-white/[0.03]">
                  <p className="text-xs text-muted-foreground mb-0.5">Position Size</p>
                  <p className="text-sm font-mono">{data.position_size_advice ?? 'N/A'}</p>
                </div>
              </div>
            </GlassCard>
          </div>
        </div>
      )}

      {!data && !loading && !error && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-20 h-20 rounded-full bg-white/[0.03] border border-white/10 flex items-center justify-center mb-4">
            <Shield className="w-10 h-10 text-muted-foreground opacity-40" />
          </div>
          <h3 className="font-semibold mb-1">Ready to Scan</h3>
          <p className="text-sm text-muted-foreground max-w-md">Paste a pump.fun token contract address above to get a comprehensive safety analysis powered by AI agents.</p>
        </div>
      )}
    </div>
  )
}

function LeaderboardScreen({ stats, analyses, sampleMode, setActiveAgent }: {
  stats: UserStats
  analyses: StoredAnalysis[]
  sampleMode: boolean
  setActiveAgent: (id: string | null) => void
}) {
  const [username, setUsername] = useState('')
  const [profileData, setProfileData] = useState<GamificationData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const storedName = loadFromLS<string>(LS_USERNAME, '')
    if (storedName) setUsername(storedName)
  }, [])

  const sampleProfile: GamificationData = {
    username: 'CryptoGuardian',
    safety_score: 85,
    total_scans: 47,
    rugs_dodged: 12,
    safety_streak_days: 8,
    rank: 15,
    achievement_points: 450,
    new_achievements: 'Rug Radar, Streak Master',
    all_achievements: 'First Scan, Rug Dodger, Safety Streak 5, Rug Radar, Streak Master, Whale Watcher',
    locked_achievements: 'Diamond Hands, 100 Club, Perfect Score, Chain Sage',
    leaderboard_position: '15th out of 1,247 users',
    profile_title: 'Rug Detector',
    encouragement_message: 'Great progress! Keep scanning to maintain your streak and climb the ranks!',
    next_milestone: 'Reach 50 scans to unlock the "Half Century" achievement',
  }

  useEffect(() => {
    if (sampleMode && !profileData) {
      setUsername('CryptoGuardian')
      setProfileData(sampleProfile)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sampleMode])

  const handleRefreshProfile = async () => {
    if (!username.trim()) return
    setLoading(true)
    setError('')
    saveToLS(LS_USERNAME, username.trim())
    setActiveAgent(GAMIFICATION_AGENT_ID)

    try {
      const recentCount = Array.isArray(analyses) ? analyses.length : 0
      const result = await callAIAgent(
        `Evaluate profile for user: ${username.trim()}. Total scans: ${stats.totalScans}, Rugs dodged: ${stats.rugsDodged}, Current streak: ${stats.safetyStreak} days. Recent analyses: ${recentCount} tokens analyzed.`,
        GAMIFICATION_AGENT_ID
      )
      setActiveAgent(null)

      if (result.success && result?.response?.status === 'success') {
        const data = safeParseResult(result?.response?.result) as GamificationData
        setProfileData(data)
      } else {
        setError(typeof result?.response?.message === 'string' ? result.response.message : 'Failed to load profile.')
      }
    } catch (err: any) {
      setError(err?.message ?? 'Network error.')
      setActiveAgent(null)
    } finally {
      setLoading(false)
    }
  }

  const profile = profileData

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-wide mb-1" style={{ textShadow: '0 0 12px rgba(0,255,255,0.4)' }}>Leaderboard & Profile</h2>
        <p className="text-sm text-muted-foreground">Track your safety rank and achievements</p>
      </div>

      <Tabs defaultValue="leaderboard" className="w-full">
        <TabsList className="bg-white/[0.05] border border-white/10">
          <TabsTrigger value="leaderboard" className="data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-400">
            <Trophy className="w-4 h-4 mr-2" /> Leaderboard
          </TabsTrigger>
          <TabsTrigger value="profile" className="data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-400">
            <Users className="w-4 h-4 mr-2" /> My Profile
          </TabsTrigger>
        </TabsList>

        <TabsContent value="leaderboard" className="mt-4">
          <GlassCard className="p-4" glow="cyan">
            <div className="space-y-2">
              {MOCK_LEADERBOARD.map((user, idx) => {
                const isTop3 = user.rank <= 3
                const rankColors = ['text-yellow-400', 'text-gray-300', 'text-amber-600']
                return (
                  <div key={idx} className={`flex items-center gap-4 p-3 rounded transition-all duration-200 ${isTop3 ? 'bg-white/[0.06] border border-white/10' : 'bg-white/[0.02] border border-transparent hover:border-white/5'}`}>
                    <div className={`w-8 h-8 flex items-center justify-center font-bold font-mono text-sm ${isTop3 ? rankColors[user.rank - 1] ?? '' : 'text-muted-foreground'}`}
                      style={isTop3 ? { textShadow: '0 0 8px currentColor' } : {}}>
                      {user.rank <= 3 ? (
                        <Star className="w-5 h-5" style={{ filter: 'drop-shadow(0 0 4px currentColor)' }} />
                      ) : (
                        `#${user.rank}`
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{user.name}</p>
                      <p className="text-xs text-muted-foreground">{user.scans} scans | {user.streak}d streak</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Score</p>
                        <p className="font-bold font-mono text-sm text-cyan-400">{user.safetyScore}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Award className="w-3 h-3 text-pink-400" />
                        <span className="text-xs font-mono">{user.badges}</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </GlassCard>
        </TabsContent>

        <TabsContent value="profile" className="mt-4 space-y-4">
          <GlassCard className="p-4" glow="cyan">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <Label className="text-xs text-muted-foreground mb-1 block">Username</Label>
                <Input
                  placeholder="Enter your username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="bg-white/[0.05] border-white/10 font-mono text-sm h-10"
                />
              </div>
              <Button
                onClick={handleRefreshProfile}
                disabled={loading || !username.trim()}
                className="h-10 self-end px-6 bg-cyan-500 hover:bg-cyan-400 text-black font-bold tracking-wide"
                style={{ boxShadow: '0 0 15px rgba(0,255,255,0.25)' }}
              >
                {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Loading...</> : 'Refresh Profile'}
              </Button>
            </div>
          </GlassCard>

          {error && (
            <div className="p-3 rounded bg-red-500/10 border border-red-500/30 text-sm text-red-400">{error}</div>
          )}

          {loading && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[1, 2, 3, 4].map(i => (
                <GlassCard key={i} className="p-4 animate-pulse">
                  <Skeleton className="h-3 w-1/2 mb-2 bg-white/[0.08]" />
                  <Skeleton className="h-6 w-2/3 bg-white/[0.05]" />
                </GlassCard>
              ))}
            </div>
          )}

          {profile && !loading && (
            <div className="space-y-4">
              {profile.profile_title && (
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-lg font-bold">{profile.username ?? username}</span>
                  <Badge variant="outline" className="bg-pink-500/20 text-pink-400 border-pink-500/30">{profile.profile_title}</Badge>
                  {profile.leaderboard_position && (
                    <span className="text-xs text-muted-foreground font-mono">{profile.leaderboard_position}</span>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <NeonStatCard title="Safety Score" value={profile.safety_score ?? 0} icon={<Shield className="w-4 h-4 text-cyan-400" />} color="cyan" />
                <NeonStatCard title="Total Scans" value={profile.total_scans ?? 0} icon={<Search className="w-4 h-4 text-pink-400" />} color="magenta" />
                <NeonStatCard title="Rugs Dodged" value={profile.rugs_dodged ?? 0} icon={<AlertTriangle className="w-4 h-4 text-yellow-400" />} color="yellow" />
                <NeonStatCard title="Streak" value={`${profile.safety_streak_days ?? 0}d`} icon={<Zap className="w-4 h-4 text-green-400" />} color="green" />
              </div>

              <div className="flex items-center gap-6 flex-wrap">
                {profile.rank !== undefined && (
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground">Rank</p>
                    <p className="text-2xl font-bold font-mono text-cyan-400" style={{ textShadow: '0 0 10px rgba(0,255,255,0.5)' }}>#{profile.rank}</p>
                  </div>
                )}
                <div className="text-center">
                  <p className="text-xs text-muted-foreground">Achievement Points</p>
                  <p className="text-2xl font-bold font-mono text-pink-400" style={{ textShadow: '0 0 10px rgba(255,0,255,0.5)' }}>{profile.achievement_points ?? 0}</p>
                </div>
              </div>

              {profile.encouragement_message && (
                <GlassCard className="p-4 border-cyan-500/20" glow="cyan">
                  <div className="flex items-start gap-2">
                    <Zap className="w-4 h-4 text-cyan-400 mt-0.5 flex-shrink-0" />
                    <p className="text-sm">{profile.encouragement_message}</p>
                  </div>
                </GlassCard>
              )}

              {profile.next_milestone && (
                <GlassCard className="p-4 border-yellow-500/20" glow="yellow">
                  <div className="flex items-start gap-2">
                    <Target className="w-4 h-4 text-yellow-400 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Next Milestone</p>
                      <p className="text-sm">{profile.next_milestone}</p>
                    </div>
                  </div>
                </GlassCard>
              )}

              {(profile.all_achievements || profile.new_achievements) && (
                <GlassCard className="p-4" glow="magenta">
                  <h3 className="font-semibold text-sm tracking-wide mb-3 flex items-center gap-2">
                    <Award className="w-4 h-4 text-pink-400" /> Achievements
                  </h3>
                  {profile.new_achievements && (
                    <div className="mb-3">
                      <p className="text-xs text-yellow-400 mb-1.5 tracking-wide uppercase">New</p>
                      <div className="flex flex-wrap gap-2">
                        {parseAchievements(profile.new_achievements).map((a, i) => (
                          <Badge key={i} variant="outline" className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30 text-xs animate-pulse">{a}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="mb-3">
                    <p className="text-xs text-green-400 mb-1.5 tracking-wide uppercase">Unlocked</p>
                    <div className="flex flex-wrap gap-2">
                      {parseAchievements(profile.all_achievements ?? '').map((a, i) => (
                        <Badge key={i} variant="outline" className="bg-green-500/10 text-green-400 border-green-500/20 text-xs">
                          <Unlock className="w-3 h-3 mr-1" />{a}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  {profile.locked_achievements && (
                    <div>
                      <p className="text-xs text-muted-foreground mb-1.5 tracking-wide uppercase">Locked</p>
                      <div className="flex flex-wrap gap-2">
                        {parseAchievements(profile.locked_achievements).map((a, i) => (
                          <Badge key={i} variant="outline" className="bg-white/[0.03] text-muted-foreground border-white/10 text-xs opacity-60">
                            <Lock className="w-3 h-3 mr-1" />{a}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </GlassCard>
              )}
            </div>
          )}

          {!profile && !loading && !error && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Users className="w-10 h-10 text-muted-foreground mb-3 opacity-40" />
              <p className="text-sm text-muted-foreground">Enter your username and click Refresh Profile to view your stats</p>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

function HistoryScreen({ analyses, sampleMode }: { analyses: StoredAnalysis[]; sampleMode: boolean }) {
  const [searchTerm, setSearchTerm] = useState('')
  const [riskFilter, setRiskFilter] = useState('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const sampleAnalyses: StoredAnalysis[] = [
    { ...SAMPLE_ANALYSIS, date: new Date().toISOString(), id: 'sample-1' },
    { ...SAMPLE_ANALYSIS, token_name: 'TREMP', overall_risk_score: 88, risk_verdict: 'EXTREME DANGER', contract_address: '9RhyTKqf...abc', date: new Date(Date.now() - 86400000).toISOString(), id: 'sample-2', actionable_summary: '**TREMP** shows multiple high-risk indicators. Creator wallet has suspicious transaction patterns, liquidity is not locked, and bot activity is extremely high. Avoid this token.', liquidity_locked: 'No - Unlocked', creator_wallet_clean: 'Suspicious - Multiple rapid sells detected', honeypot_status: 'Potential honeypot mechanisms found', mint_authority_revoked: 'Not revoked', rug_pull_risk_level: 'High', scam_score: 85, sentiment_score: 20, trade_risk_score: 90 },
    { ...SAMPLE_ANALYSIS, token_name: 'MYRO', overall_risk_score: 55, risk_verdict: 'CAUTION', contract_address: '4KpEfG8n...xyz', date: new Date(Date.now() - 172800000).toISOString(), id: 'sample-3', actionable_summary: '**MYRO** has mixed signals. Liquidity is partially locked but creator wallet shows some unusual patterns. Community sentiment is moderate. Proceed with caution and small positions only.', liquidity_locked: 'Partial - 40% locked for 6 months', scam_score: 45, sentiment_score: 55, trade_risk_score: 50 },
  ]

  const allAnalyses = sampleMode ? sampleAnalyses : (Array.isArray(analyses) ? analyses : [])

  const filtered = allAnalyses.filter(a => {
    const name = (a?.token_name ?? '').toLowerCase()
    const addr = (a?.contract_address ?? '').toLowerCase()
    const matchSearch = !searchTerm || name.includes(searchTerm.toLowerCase()) || addr.includes(searchTerm.toLowerCase())

    let matchRisk = true
    if (riskFilter !== 'all') {
      const verdict = (a?.risk_verdict ?? '').toUpperCase()
      if (riskFilter === 'safe') matchRisk = verdict.includes('SAFE') && !verdict.includes('DANGER')
      if (riskFilter === 'caution') matchRisk = verdict.includes('CAUTION')
      if (riskFilter === 'danger') matchRisk = verdict.includes('DANGER')
    }

    return matchSearch && matchRisk
  })

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-wide mb-1" style={{ textShadow: '0 0 12px rgba(0,255,255,0.4)' }}>Trade History</h2>
        <p className="text-sm text-muted-foreground">Review your past token analyses</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <Input
            placeholder="Search by token name or address..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="bg-white/[0.05] border-white/10 text-sm h-10"
          />
        </div>
        <Select value={riskFilter} onValueChange={setRiskFilter}>
          <SelectTrigger className="w-[160px] bg-white/[0.05] border-white/10 h-10">
            <SelectValue placeholder="Filter by risk" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Levels</SelectItem>
            <SelectItem value="safe">Safe</SelectItem>
            <SelectItem value="caution">Caution</SelectItem>
            <SelectItem value="danger">Danger</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Clock className="w-10 h-10 text-muted-foreground mb-3 opacity-40" />
          <p className="text-sm text-muted-foreground">{allAnalyses.length === 0 ? 'No analyses recorded yet. Start scanning tokens!' : 'No results match your filters.'}</p>
        </div>
      ) : (
        <ScrollArea className="h-[calc(100vh-320px)]">
          <div className="space-y-2 pr-2">
            {filtered.map((a, idx) => {
              const score = a?.overall_risk_score ?? 0
              const color = getRiskColor(score)
              const isExpanded = expandedId === (a?.id ?? `idx-${idx}`)

              return (
                <GlassCard key={a?.id ?? idx} className="overflow-hidden" glow="none">
                  <button
                    onClick={() => setExpandedId(isExpanded ? null : (a?.id ?? `idx-${idx}`))}
                    className="w-full p-4 flex items-center gap-4 text-left hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="w-10 h-10 rounded flex items-center justify-center font-bold font-mono text-sm flex-shrink-0" style={{ color, textShadow: `0 0 8px ${color}`, background: 'rgba(255,255,255,0.03)' }}>
                      {score}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm truncate">{a?.token_name ?? 'Unknown'}</span>
                        <Badge variant="outline" className={`text-xs shrink-0 ${getVerdictStyle(a?.risk_verdict ?? '')}`}>{a?.risk_verdict ?? 'N/A'}</Badge>
                      </div>
                      <p className="text-xs font-mono text-muted-foreground truncate">{a?.contract_address ?? ''}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs text-muted-foreground">{a?.date ? new Date(a.date).toLocaleDateString() : ''}</p>
                    </div>
                    {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />}
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 border-t border-white/5 pt-3 space-y-3">
                      {a?.actionable_summary && (
                        <div>
                          <p className="text-xs text-cyan-400 tracking-wide uppercase mb-1">Summary</p>
                          {renderMarkdown(a.actionable_summary)}
                        </div>
                      )}
                      <Separator className="bg-white/5" />
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                        <div><span className="text-muted-foreground">Scam Score: </span><span className="font-mono">{a?.scam_score ?? 'N/A'}</span></div>
                        <div><span className="text-muted-foreground">Sentiment: </span><span className="font-mono">{a?.sentiment_score ?? 'N/A'}</span></div>
                        <div><span className="text-muted-foreground">Trade Risk: </span><span className="font-mono">{a?.trade_risk_score ?? 'N/A'}</span></div>
                        <div><span className="text-muted-foreground">Liquidity: </span><span className="font-mono">{a?.liquidity_locked ?? 'N/A'}</span></div>
                        <div><span className="text-muted-foreground">Honeypot: </span><span className="font-mono">{a?.honeypot_status ?? 'N/A'}</span></div>
                        <div><span className="text-muted-foreground">Mint Auth: </span><span className="font-mono">{a?.mint_authority_revoked ?? 'N/A'}</span></div>
                        <div><span className="text-muted-foreground">Rug Risk: </span><span className="font-mono">{a?.rug_pull_risk_level ?? 'N/A'}</span></div>
                        <div><span className="text-muted-foreground">Bot Activity: </span><span className="font-mono">{a?.bot_activity ?? 'N/A'}</span></div>
                        <div><span className="text-muted-foreground">Red Flags: </span><span className="font-mono">{a?.social_red_flags ?? 'None'}</span></div>
                      </div>
                      <Separator className="bg-white/5" />
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div><span className="text-muted-foreground">Max Buy: </span><span className="font-mono">{a?.max_recommended_buy ?? 'N/A'}</span></div>
                        <div><span className="text-muted-foreground">Stop Loss: </span><span className="font-mono">{a?.suggested_stop_loss ?? 'N/A'}</span></div>
                        <div><span className="text-muted-foreground">Take Profit: </span><span className="font-mono">{a?.take_profit_targets ?? 'N/A'}</span></div>
                        <div><span className="text-muted-foreground">Position Size: </span><span className="font-mono">{a?.position_size_advice ?? 'N/A'}</span></div>
                      </div>
                    </div>
                  )}
                </GlassCard>
              )
            })}
          </div>
        </ScrollArea>
      )}
    </div>
  )
}

// --- Error Boundary ---
class PageErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// --- Agent Info ---
const AGENTS = [
  { id: COORDINATOR_AGENT_ID, name: 'Token Analysis Coordinator', purpose: 'Orchestrates scam, sentiment, and trade sub-agents' },
  { id: GAMIFICATION_AGENT_ID, name: 'Gamification Agent', purpose: 'Tracks achievements, scores, and leaderboard' },
]

// --- Main Page ---
export default function Page() {
  const [activeScreen, setActiveScreen] = useState<'dashboard' | 'analyzer' | 'leaderboard' | 'history'>('dashboard')
  const [sampleMode, setSampleMode] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const [stats, setStats] = useState<UserStats>({ totalScans: 0, rugsDodged: 0, safetyStreak: 0 })
  const [analyses, setAnalyses] = useState<StoredAnalysis[]>([])

  useEffect(() => {
    setStats(loadFromLS<UserStats>(LS_STATS, { totalScans: 0, rugsDodged: 0, safetyStreak: 0 }))
    setAnalyses(loadFromLS<StoredAnalysis[]>(LS_ANALYSES, []))
  }, [])

  const handleAnalysisComplete = useCallback((analysis: StoredAnalysis) => {
    setAnalyses(prev => {
      const updated = [analysis, ...prev].slice(0, 50)
      saveToLS(LS_ANALYSES, updated)
      return updated
    })
    setStats(prev => {
      const verdict = (analysis?.risk_verdict ?? '').toUpperCase()
      const isDanger = verdict.includes('DANGER') || verdict.includes('EXTREME')
      const updated = {
        totalScans: prev.totalScans + 1,
        rugsDodged: isDanger ? prev.rugsDodged + 1 : prev.rugsDodged,
        safetyStreak: isDanger ? prev.safetyStreak + 1 : prev.safetyStreak,
      }
      saveToLS(LS_STATS, updated)
      return updated
    })
  }, [])

  const navItems = [
    { key: 'dashboard' as const, icon: Home, label: 'Dashboard' },
    { key: 'analyzer' as const, icon: Shield, label: 'Analyzer' },
    { key: 'leaderboard' as const, icon: Trophy, label: 'Leaderboard' },
    { key: 'history' as const, icon: Clock, label: 'History' },
  ]

  return (
    <PageErrorBoundary>
      <div className="min-h-screen bg-background text-foreground font-sans">
        {/* Mobile Header */}
        <div className="lg:hidden fixed top-0 left-0 right-0 z-50 h-14 backdrop-blur-[12px] bg-card/80 border-b border-white/10 flex items-center px-4 gap-3">
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-1.5 rounded hover:bg-white/[0.05] transition-colors">
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-cyan-400" style={{ filter: 'drop-shadow(0 0 6px rgba(0,255,255,0.6))' }} />
            <span className="font-bold tracking-wide text-sm">PumpGuard AI</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Label htmlFor="sample-mobile" className="text-xs text-muted-foreground">Sample</Label>
            <Switch id="sample-mobile" checked={sampleMode} onCheckedChange={setSampleMode} />
          </div>
        </div>

        {/* Sidebar Overlay (mobile) */}
        {sidebarOpen && (
          <div className="lg:hidden fixed inset-0 z-40 bg-black/50" onClick={() => setSidebarOpen(false)} />
        )}

        {/* Sidebar */}
        <aside className={`fixed top-0 left-0 z-50 h-full w-64 lg:w-64 backdrop-blur-[12px] bg-card/90 border-r border-white/10 flex flex-col transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>
          <div className="p-5 flex items-center gap-3 border-b border-white/5">
            <Shield className="w-7 h-7 text-cyan-400" style={{ filter: 'drop-shadow(0 0 8px rgba(0,255,255,0.6))' }} />
            <div>
              <h1 className="font-bold tracking-wide text-sm" style={{ textShadow: '0 0 8px rgba(0,255,255,0.4)' }}>PumpGuard AI</h1>
              <p className="text-xs text-muted-foreground">Token Safety Scanner</p>
            </div>
          </div>

          <nav className="flex-1 p-3 space-y-1">
            {navItems.map(item => {
              const isActive = activeScreen === item.key
              return (
                <button
                  key={item.key}
                  onClick={() => { setActiveScreen(item.key); setSidebarOpen(false) }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded text-sm font-medium tracking-wide transition-all duration-200 ${isActive ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 'text-muted-foreground hover:text-foreground hover:bg-white/[0.03] border border-transparent'}`}
                  style={isActive ? { boxShadow: '0 0 10px rgba(0,255,255,0.1)' } : {}}
                >
                  <item.icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {isActive && <ChevronRight className="w-3 h-3 ml-auto" />}
                </button>
              )
            })}
          </nav>

          <div className="p-3 border-t border-white/5">
            <div className="flex items-center justify-between px-3 mb-3">
              <Label htmlFor="sample-desktop" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
              <Switch id="sample-desktop" checked={sampleMode} onCheckedChange={setSampleMode} />
            </div>
            <Separator className="bg-white/5 mb-3" />
            <div className="px-3">
              <p className="text-xs text-muted-foreground tracking-wide uppercase mb-2">Agents</p>
              <div className="space-y-1.5">
                {AGENTS.map(agent => (
                  <div key={agent.id} className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${activeAgentId === agent.id ? 'bg-cyan-400 animate-pulse' : 'bg-muted-foreground/40'}`} style={activeAgentId === agent.id ? { boxShadow: '0 0 6px rgba(0,255,255,0.6)' } : {}} />
                    <span className="text-xs text-muted-foreground truncate" title={agent.purpose}>{agent.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="lg:ml-64 min-h-screen pt-14 lg:pt-0">
          <div className="p-4 md:p-6 lg:p-8 max-w-6xl mx-auto">
            {activeScreen === 'dashboard' && (
              <DashboardScreen stats={stats} analyses={analyses} sampleMode={sampleMode} />
            )}
            {activeScreen === 'analyzer' && (
              <TokenAnalyzerScreen onAnalysisComplete={handleAnalysisComplete} sampleMode={sampleMode} setActiveAgent={setActiveAgentId} />
            )}
            {activeScreen === 'leaderboard' && (
              <LeaderboardScreen stats={stats} analyses={analyses} sampleMode={sampleMode} setActiveAgent={setActiveAgentId} />
            )}
            {activeScreen === 'history' && (
              <HistoryScreen analyses={analyses} sampleMode={sampleMode} />
            )}
          </div>
        </main>
      </div>
    </PageErrorBoundary>
  )
}
