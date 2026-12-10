import { Caption1, Image } from '@fluentui/react-components';

const Footer = () => (
  <footer className="app-footer">
    <div className="footer-content">
      <Image src="/Logo-IDL.png" alt="" fit="contain" className="footer-logo" />
      <Caption1>© {new Date().getFullYear()} CivicFlow · Intendencia Departamental de Lavalleja</Caption1>
    </div>
  </footer>
);

export default Footer;
