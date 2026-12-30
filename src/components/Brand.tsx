import { Link } from 'react-router-dom';
export default function Brand({ light = false }: { light?: boolean }) { return <Link className={`brand ${light ? 'brand-light' : ''}`} to="/" aria-label="Skillspan home"><span className="brand-mark">s.</span><span>skillspan</span></Link>; }
