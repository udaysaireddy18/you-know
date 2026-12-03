import SiteHeader from '../components/layout/SiteHeader';
import Footer from '../components/layout/Footer';
import BackgroundFX from '../components/landing/BackgroundFX';
import Hero from '../components/landing/Hero';
import StatsStrip from '../components/landing/StatsStrip';
import ModesSection from '../components/landing/ModesSection';
import FeaturesSection from '../components/landing/FeaturesSection';
import LeaderboardPreview from '../components/landing/LeaderboardPreview';
import MobileHome from '../components/mobile/MobileHome';
import { useEffect } from 'react';

const TICKER = ['WILD', '+4', 'REVERSE', 'SKIP', 'THINK FAST', 'PLAY SMART', 'WIN BIG', '+2', 'UNO'];

export default function LandingPage() {
  useEffect(() => {
    document.title = 'YOU KNOW — Think Fast. Play Smart. Win Big.';
  }, []);

  return (
    <div className="landing">
      <BackgroundFX />
      <SiteHeader />
      <main>
        <MobileHome />

        <div className="landing__desktop">
          <Hero />
          <StatsStrip />

          <div className="ticker" aria-hidden="true">
            <div className="ticker__track">
              {[0, 1].map((dup) => (
                <div className="ticker__group" key={dup}>
                  {TICKER.map((word) => (
                    <span key={`${dup}-${word}`} className="ticker__item">
                      {word}
                      <i />
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <ModesSection />
          <FeaturesSection />
          <LeaderboardPreview />
        </div>
      </main>
      <Footer />
    </div>
  );
}
