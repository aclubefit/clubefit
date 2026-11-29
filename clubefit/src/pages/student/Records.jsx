import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { supabase, traduzErro, diaLocal } from '../../lib'

export default function Records() {
  const { profile } = useAuth()
  const [lista, setLista] = useState([])
  const [exercicio, setExercicio] = useState('')
  const [valor, setValor] = useState('')
  const [data, setData] = useState(diaLocal())
  const [obs, setObs] = useState('')
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    const { data: d, error } = await supabase.from('personal_records').select('*').eq('student_id', profile.id)
      .order('recorded_on', { ascending: false }).order('created_at', { ascending: false }).limit(200)
    if (error) setErro(traduzErro(error))
    setLista(d || [])
  }, [profile.id])
  useEffect(() => { carregar() }, [carregar])

  async function salvar(e) {
    e.preventDefault(); setErro('')
    const { error } = await supabase.from('personal_records').insert({
      exercise: exercicio.trim(), value: valor.trim(), recorded_on: data, notes: obs.trim() || null,
    })
    if (error) return setErro(traduzErro(error))
    setValor(''); setObs(''); carregar()
  }

  async function excluir(id) {
    if (!window.confirm('Excluir este recorde?')) return
    const { error } = await supabase.from('personal_records').delete().eq('id', id)
    if (error) setErro(traduzErro(error)); else carregar()
  }

  const grupos = {}
  lista.forEach((r) => { (grupos[r.exercise] = grupos[r.exercise] || []).push(r) })

  return (
    <div className="list one">
      <form className="card" onSubmit={salvar}>
        <h2>Novo recorde</h2>
        <label className="field"><span>Exercício</span>
          <input required minLength={2} maxLength={80} value={exercicio} onChange={(e) => setExercicio(e.target.value)} placeholder="Ex.: Supino reto" /></label>
        <label className="field"><span>Resultado</span>
          <input required maxLength={40} value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Ex.: 40 kg x 8 repetições" /></label>
        <div className="row2">
          <label className="field"><span>Data</span>
            <input type="date" max={diaLocal()} value={data} onChange={(e) => setData(e.target.value)} /></label>
          <label className="field"><span>Observação</span>
            <input maxLength={200} value={obs} onChange={(e) => setObs(e.target.value)} /></label>
        </div>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="btn">Registrar recorde</button>
      </form>

      {lista.length === 0 && <p className="muted">Nenhum recorde registrado ainda.</p>}
      {Object.entries(grupos).map(([nome, itens]) => (
        <article className="card" key={nome}>
          <h2>{nome}</h2>
          {itens.map((r, i) => (
            <div className="log" key={r.id}>
              <span>
                <strong>{r.value}</strong>{i === 0 ? ' • mais recente' : ''}
                <span className="muted block">{new Date(r.recorded_on + 'T00:00').toLocaleDateString('pt-BR')}{r.notes ? ` • ${r.notes}` : ''}</span>
              </span>
              <button className="btn ghost small" onClick={() => excluir(r.id)}>Excluir</button>
            </div>
          ))}
        </article>
      ))}
    </div>
  )
}
