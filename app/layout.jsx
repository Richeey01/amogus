import './style.css';

export const metadata = {title:'Орбита 4'};
export const viewport = {themeColor:'#08090d'};

export default function Layout({children}) {
  return <html lang="ru"><body>{children}</body></html>;
}
