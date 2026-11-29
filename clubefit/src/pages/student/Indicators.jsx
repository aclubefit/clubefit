import { useState } from 'react'
import Health from './Health'
import Daily from './Daily'
import Records from './Records'

const ABAS = ['Saúde', 'Dia a dia', 'Recordes']

export default function Indicators() {
  const [aba, setAba] = useState(ABAS[0])
  return (
    <section>
      <h1>Indicadores</h1>
      <div className="chips" role="tablist" aria-label="Indicadores">
        {ABAS.map((a) => (
          <button key={a} role="tab" aria-selected={a === aba} className={a === aba ? 'chip on' : 'chip'} onClick={() => setAba(a)}>{a}</button>
        ))}
      </div>
      {aba === 'Saúde' && <Health />}
      {aba === 'Dia a dia' && <Daily />}
      {aba === 'Recordes' && <Records />}
    </section>
  )
}
