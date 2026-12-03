import { Link } from 'react-router-dom';
import SiteHeader from '../components/layout/SiteHeader';
import Footer from '../components/layout/Footer';
import BackgroundFX from '../components/landing/BackgroundFX';
import PageHeader from '../components/layout/PageHeader';

export default function PlaceholderPage({ eyebrow = 'Arena', title = 'COMING ONLINE', copy = 'This module is being wired up.' }) {
  return (
    <div className="page">
      <BackgroundFX variant="inner" />
      <SiteHeader variant="inner" />
      <PageHeader eyebrow={eyebrow} title={title} copy={copy} />
      <main className="container" style={{ padding: '60px 0 140px' }}>
        <Link to="/play" className="btn btn-primary">Return to arena</Link>
      </main>
      <Footer />
    </div>
  );
}
