import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { supabase, traduzErro, diaLocal, numero, imc, classeImc, idadeEm } from '../../lib'

function Grafico({ pontos }) {
  if (pontos.length < 2) return <p className="muted">Registre pelo menos 2 pesos para ver o gráfico de evolução.</p>
  const W = 320, H = 150, P = 28
  const ys = pontos.map((p) => p.y)
  const min = Math.min(...ys), max = Math.max(...ys), span = max - min || 1
  const px = (i) => P + (i * (W - 2 * P)) / (pontos.length - 1)
  const py = (y) => H - P - ((y - min) * (H - 2 * P)) / span
  const d = pontos.map((p, i) => `${i ? 'L' : 'M'}${px(i)},${py(p.y)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Evolução do peso">
      <path d={d} fill="none" stroke="#e11d2e" strokeWidth="3" strokeLinejoin="round" />
      {pontos.map((p, i) => <circle key={i} cx={px(i)} cy={py(p.y)} r="4" fill="#e11d2e" />)}
      <text x={P} y="14" fill="#9b9ba3" fontSize="11">{max.toFixed(1)} kg</text>
      <text x={P} y={H - 6} fill="#9b9ba3" fontSize="11">{min.toFixed(1)} kg</text>
    </svg>
  )
}

export default function Health() {
  const { profile, refreshProfile } = useAuth()
  const [pesos, setPesos] = useState([])
  const [pas, setPas] = useState([])
  const [peso, setPeso] = useState('')
  const [dataPeso, setDataPeso] = useState(diaLocal())
  const [altura, setAltura] = useState(profile.height_cm ?? '')
  const [sis, setSis] = useState('')
  const [dia, setDia] = useState('')
  const [pul, setPul] = useState('')
  const [obs, setObs] = useState('')
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')

  const carregar = useCallback(async () => {
    const [w, b] = await Promise.all([
      supabase.from('weight_logs').select('*').eq('student_id', profile.id).order('measured_on', { ascending: false }).order('created_at', { ascending: false }).limit(60),
      supabase.from('blood_pressure_logs').select('*').eq('student_id', profile.id).order('measured_at', { ascending: false }).limit(20),
    ])
    if (w.error || b.error) setErro(traduzErro(w.error || b.error))
    setPesos(w.data || []); setPas(b.data || [])
  }, [profile.id])
  useEffect(() => { carregar() }, [carregar])

  const aviso = (m) => { setOk(m); setTimeout(() => setOk(''), 3000) }

  async function salvarPeso(e) {
    e.preventDefault(); setErro('')
    const n = numero(peso)
    if (n === null || n < 20 || n > 400) return setErro('Digite um peso válido, em kg. Exemplo: 68,5')
    const { error } = await supabase.from('weight_logs').insert({ weight_kg: n, measured_on: dataPeso })
    if (error) return setErro(traduzErro(error))
    setPeso(''); aviso('Peso registrado.'); carregar()
  }

  async function salvarAltura(e) {
    e.preventDefault(); setErro('')
    const n = numero(altura)
    if (n === null || n < 50 || n > 250) return setErro('Digite a altura em centímetros. Exemplo: 165')
    const { error } = await supabase.from('profiles').update({ height_cm: n }).eq('id', profile.id)
    if (error) return setErro(traduzErro(error))
    aviso('Altura salva.'); refreshProfile()
  }

  async function salvarPA(e) {
    e.preventDefault(); setErro('')
    const s = numero(sis), d = numero(dia), p = pul === '' ? null : numero(pul)
    if (s === null || d === null || s < 50 || s > 300 || d < 30 || d > 200) return setErro('Digite a pressão com os dois valores. Exemplo: 120 e 80')
    if (s <= d) return setErro('O primeiro valor (sistólica) precisa ser maior que o segundo (diastólica).')
    if (p !== null && (p < 20 || p > 250)) return setErro('Pulso inválido.')
    const { error } = await supabase.from('blood_pressure_logs').insert({
      systolic: Math.round(s), diastolic: Math.round(d), pulse: p === null ? null : Math.round(p), notes: obs.trim() || null,
    })
    if (error) return setErro(traduzErro(error))
    setSis(''); setDia(''); setPul(''); setObs(''); aviso('Pressão registrada.'); carregar()
  }

  async function excluir(tabela, id) {
    if (!window.confirm('Excluir este registro?')) return
    const { error } = await supabase.from(tabela).delete().eq('id', id)
    if (error) setErro(traduzErro(error)); else carregar()
  }

  const ultimo = pesos[0]
  const valorImc = imc(Number(ultimo?.weight_kg), Number(profile.height_cm))
  const idade = idadeEm(profile.birth_date)
  const pontos = pesos.slice(0, 20).reverse().map((p) => ({ y: Number(p.weight_kg) }))

  return (
    <div className="list one">
      {erro && <p className="erro" role="alert">{erro}</p>}
      {ok && <p className="ok">{ok}</p>}

      <article className="card">
        <h2>Peso</h2>
        <p className="big">{ultimo ? `${Number(ultimo.weight_kg).toFixed(1)} kg` : '—'}</p>
        <p className="muted">{ultimo ? `Último registro: ${new Date(ultimo.measured_on + 'T00:00').toLocaleDateString('pt-BR')}` : 'Nenhum peso registrado ainda.'}</p>
        <Grafico pontos={pontos} />
        <form className="row2" onSubmit={salvarPeso}>
          <label className="field"><span>Peso (kg)</span>
            <input inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value)} placeholder="Ex.: 68,5" /></label>
          <label className="field"><span>Data</span>
            <input type="date" max={diaLocal()} value={dataPeso} onChange={(e) => setDataPeso(e.target.value)} /></label>
          <button className="btn small span2">Registrar peso</button>
        </form>
        {pesos.slice(0, 5).map((p) => (
          <div className="log" key={p.id}>
            <span>{new Date(p.measured_on + 'T00:00').toLocaleDateString('pt-BR')} • {Number(p.weight_kg).toFixed(1)} kg</span>
            <button className="btn ghost small" onClick={() => excluir('weight_logs', p.id)}>Excluir</button>
          </div>
        ))}
      </article>

      <article className="card">
        <h2>IMC</h2>
        <p className="big">{valorImc ? valorImc.toFixed(1) : '—'}</p>
        {valorImc && idade !== null && idade >= 18 && <p className="muted">{classeImc(valorImc)} (referência geral para adultos)</p>}
        {valorImc && idade !== null && idade < 18 && <p className="muted">Para menores de 18 anos, a classificação depende da idade e deve ser feita por um profissional.</p>}
        {!valorImc && <p className="muted">Informe sua altura e registre seu peso para calcular.</p>}
        <form className="row2" onSubmit={salvarAltura}>
          <label className="field"><span>Altura (cm)</span>
            <input inputMode="decimal" value={altura} onChange={(e) => setAltura(e.target.value)} placeholder="Ex.: 165" /></label>
          <button className="btn small">Salvar altura</button>
        </form>
      </article>

      <article className="card">
        <h2>Pressão arterial</h2>
        <form className="row2" onSubmit={salvarPA}>
          <label className="field"><span>Máxima (sistólica)</span>
            <input inputMode="numeric" value={sis} onChange={(e) => setSis(e.target.value)} placeholder="120" /></label>
          <label className="field"><span>Mínima (diastólica)</span>
            <input inputMode="numeric" value={dia} onChange={(e) => setDia(e.target.value)} placeholder="80" /></label>
          <label className="field"><span>Pulso (opcional)</span>
            <input inputMode="numeric" value={pul} onChange={(e) => setPul(e.target.value)} placeholder="72" /></label>
          <label className="field"><span>Observação (opcional)</span>
            <input maxLength={200} value={obs} onChange={(e) => setObs(e.target.value)} /></label>
          <button className="btn small span2">Registrar pressão</button>
        </form>
        {pas.length === 0 && <p className="muted">Nenhuma medição registrada.</p>}
        {pas.slice(0, 8).map((p) => (
          <div className="log" key={p.id}>
            <span>
              <strong>{p.systolic}/{p.diastolic}</strong>{p.pulse ? ` • ${p.pulse} bpm` : ''}
              <span className="muted block">{new Date(p.measured_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}{p.notes ? ` • ${p.notes}` : ''}</span>
            </span>
            <button className="btn ghost small" onClick={() => excluir('blood_pressure_logs', p.id)}>Excluir</button>
          </div>
        ))}
      </article>

      <p className="muted nota">Os valores são registrados por você, manualmente, e não substituem avaliação ou orientação de um profissional de saúde.</p>
    </div>
  )
}
