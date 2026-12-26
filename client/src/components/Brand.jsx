export default function Brand({ onHome }) {
  return <button className="brand" onClick={onHome} aria-label="Ace Gamer Shop home">
    <img className="brand-logo" src="/ace-gamer-logo.png" alt="Ace Gamer Shop logo"/>
    <span><b>ACE GAMER SHOP</b><small>DRIVE BUILDER</small></span>
  </button>;
}
