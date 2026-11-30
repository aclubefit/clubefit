export default function Logo({ small }) {
  const tam = small ? 40 : 84
  return (
    <div className={small ? 'logo logo-sm' : 'logo'}>
      <img className="logo-img" src="/icons/icon-192.png" alt="" width={tam} height={tam} />
      <span className="logo-text">
        <span className="logo-main">CLUBE<b>FIT</b></span>
        <span className="logo-sub">ACADEMIA IN CESC</span>
      </span>
    </div>
  )
}
