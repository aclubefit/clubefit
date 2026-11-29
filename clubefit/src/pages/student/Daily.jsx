import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { supabase, traduzErro, diaLocal, numero, mmss } from '../../lib'

const PASSO_AGUA = 250
const ROTULO = { water_ml: 'Água', calories: 'Calorias', steps: 'Passos' }

function Barra({ valor, meta }) {
  const pct = meta > 0 ? Math.min(100, Math.round((valor / meta) * 100)) : 0
  return <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100"><span style={{ width: `${pct}%` }} /></div>
}

export default function Daily() {
  const { profile } = useAuth()
  const hoje = diaLocal()
  const [metas, setMetas] = useState({ water_ml: 2000, calories: 300, steps: 10000 })
  const [linhas, setLinhas] = useState([])
  const [atividades, setAtividades] = useState([])
  const [cal, setCal] = useState('')
  const [passos, setPassos] = useState('')
  const [editMetas, setEditMetas] = useState(false)
  const [formMetas, setFormMetas] = useState({ water: '2', calories: '300', steps: '10000' })
  const [erro, setErro] = useState('')
  const [base, setBase] = useState(0)
  const [inicio, setInicio] = useState(null)
  const [agora, setAgora] = useState(Date.now())

  const carregar = useCallback(async () => {
    const seteDias = new Date(); seteDias.setDate(seteDias.getDate() - 6)
    const [g, m, a] = await Promise.all([
      supabase.from('student_goals').select('*').eq('student_id', profile.id).maybeSingle(),
      supabase.from('daily_metrics').select('*').eq('student_id', profile.id).gte('day', diaLocal(seteDias)),
      supabase.from('activity_logs').select('*').eq('student_id', profile.id).order('finished_at', { ascending: false }).limit(5),
    ])
    if (g.error || m.error || a.error) setErro(traduzErro(g.error || m.error || a.error))
    if (g.data) {
      setMetas({ water_ml: g.data.water_ml, calories: g.data.calories, steps: g.data.steps })
      setFormMetas({ water: String(g.data.water_ml / 1000), calories: String(g.data.calories), steps: String(g.data.steps) })
    }
    setLinhas(m.data || []); setAtividades(a.data || [])
  }, [profile.id])
  useEffect(() => { carregar() }, [carregar])

  useEffect(() => {
    if (!inicio) return
    const t = setInterval(() => setAgora(Date.now()), 250)
    return () => clearInterval(t)
  }, [inicio])

  const valor = (kind, dia = hoje) => linhas.find((l) => l.day === dia && l.kind === kind)?.value ?? 0

  async function salvarValor(kind, v) {
    setErro('')
    const antigo = linhas
    setLinhas([...linhas.filter((l) => !(l.day === hoje && l.kind === kind)), { student_id: profile.id, day: hoje, kind, value: v }])
    const { error } = await supabase.from('daily_metrics').upsert({ student_id: profile.id, day: hoje, kind, value: v }, { onConflict: 'student_id,day,kind' })
    if (error) { setErro(traduzErro(error)); setLinhas(antigo) }
  }

  const agua = (delta) => salvarValor('water_ml', Math.max(0, valor('water_ml') + delta))

  async function registrar(kind, texto, limpar) {
    const n = numero(texto)
    if (n === null || n < 0) return setErro('Digite um número válido.')
    await salvarValor(kind, Math.round(n)); limpar('')
  }

  async function salvarMetas(e) {
    e.preventDefault(); setErro('')
    const agua = numero(formMetas.water), c = numero(formMetas.calories), s = numero(formMetas.steps)
    if ([agua, c, s].some((x) => x === null || x < 0)) return setErro('Preencha as três metas com números.')
    const novas = { water_ml: Math.round(agua * 1000), calories: Math.round(c), steps: Math.round(s) }
    const { error } = await supabase.from('student_goals').upsert({ student_id: profile.id, ...novas }, { onConflict: 'student_id' })
    if (error) return setErro(traduzErro(error))
    setMetas(novas); setEditMetas(false)
  }

  const decorrido = base + (inicio ? agora - inicio : 0)
  const iniciar = () => { setInicio(Date.now()); setAgora(Date.now()) }
  const pausar = () => { setBase(base + (Date.now() - inicio)); setInicio(null) }
  async function finalizar() {
    const total = Math.round((base + (inicio ? Date.now() - inicio : 0)) / 1000)
    setBase(0); setInicio(null)
    if (total < 1) return
    const { error } = await supabase.from('activity_logs').insert({ seconds: total })
    if (error) setErro(traduzErro(error)); else carregar()
  }

  const dias = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return diaLocal(d) })
  const ml = valor('water_ml')

  return (
    <div className="list one">
      {erro && <p className="erro" role="alert">{erro}</p>}

      <article className="card">
        <h2>Consumo de água</h2>
        <p className="big azul">{(ml / 1000).toFixed(2)} L <span className="muted">/ {(metas.water_ml / 1000).toFixed(2)} L</span></p>
        <Barra valor={ml} meta={metas.water_ml} />
        <div className="row">
          <button className="btn ghost" onClick={() => agua(-PASSO_AGUA)} disabled={ml === 0} aria-label="Diminuir 250 ml">− 250 ml</button>
          <button className="btn" onClick={() => agua(PASSO_AGUA)} aria-label="Adicionar 250 ml">+ 250 ml</button>
        </div>
      </article>

      <article className="card">
        <h2>Calorias gastas</h2>
        <p className="big">{valor('calories')} <span className="muted">/ {metas.calories} kcal</span></p>
        <Barra valor={valor('calories')} meta={metas.calories} />
        <div className="row">
          <input className="inline" inputMode="numeric" placeholder="Total de hoje (kcal)" value={cal} onChange={(e) => setCal(e.target.value)} aria-label="Calorias de hoje" />
          <button className="btn small" onClick={() => registrar('calories', cal, setCal)}>Registrar</button>
        </div>
        <p className="muted nota">Registro manual, informado por você.</p>
      </article>

      <article className="card">
        <h2>Passos</h2>
        <p className="big">{valor('steps')} <span className="muted">/ {metas.steps}</span></p>
        <Barra valor={valor('steps')} meta={metas.steps} />
        <div className="row">
          <input className="inline" inputMode="numeric" placeholder="Total de hoje" value={passos} onChange={(e) => setPassos(e.target.value)} aria-label="Passos de hoje" />
          <button className="btn small" onClick={() => registrar('steps', passos, setPassos)}>Registrar</button>
        </div>
        <p className="muted nota">Registro manual, informado por você.</p>
      </article>

      <article className="card">
        <h2>Cronômetro</h2>
        <p className="big">{mmss(decorrido / 1000)}</p>
        <div className="row">
          {!inicio && <button className="btn" onClick={iniciar}>{decorrido > 0 ? 'Continuar' : 'Iniciar'}</button>}
          {inicio && <button className="btn ghost" onClick={pausar}>Pausar</button>}
          <button className="btn ghost" onClick={finalizar} disabled={decorrido < 1000}>Finalizar</button>
        </div>
        {atividades.map((a) => (
          <div className="log" key={a.id}>
            <span>{mmss(a.seconds)}<span className="muted block">{new Date(a.finished_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span></span>
          </div>
        ))}
      </article>

      <article className="card">
        <div className="row between"><h2>Últimos 7 dias</h2>
          <button className="btn ghost small" onClick={() => setEditMetas(!editMetas)}>{editMetas ? 'Fechar' : 'Editar metas'}</button></div>
        {editMetas && (
          <form className="row2" onSubmit={salvarMetas}>
            <label className="field"><span>Água (litros)</span>
              <input inputMode="decimal" value={formMetas.water} onChange={(e) => setFormMetas({ ...formMetas, water: e.target.value })} /></label>
            <label className="field"><span>Calorias (kcal)</span>
              <input inputMode="numeric" value={formMetas.calories} onChange={(e) => setFormMetas({ ...formMetas, calories: e.target.value })} /></label>
            <label className="field"><span>Passos</span>
              <input inputMode="numeric" value={formMetas.steps} onChange={(e) => setFormMetas({ ...formMetas, steps: e.target.value })} /></label>
            <button className="btn small span2">Salvar metas</button>
          </form>
        )}
        {dias.map((d) => (
          <div className="log" key={d}>
            <span>{new Date(d + 'T00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}</span>
            <span className="muted">{(valor('water_ml', d) / 1000).toFixed(2)} L • {valor('calories', d)} kcal • {valor('steps', d)} passos</span>
          </div>
        ))}
      </article>
    </div>
  )
}
