import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import About from '@/components/About';
import TechStack from '@/components/TechStack';
import Projects from '@/components/Projects';
import Experience from '@/components/Experience';
import Education from '@/components/Education';
import Contact from '@/components/Contact';
import Footer from '@/components/Footer';
import SmoothScroll from '@/components/SmoothScroll';
import { SocialDock } from '@/components/SocialLinks';
import { MAIN_CONTENT_ID } from '@/lib/siteConfig';

export default function Home() {
  return (
    <SmoothScroll>
      <Navbar />
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="relative min-h-screen outline-none">
        <Hero />
        <About />
        <TechStack />
        <Projects />
        <Experience />
        <Education />
        <Contact />
      </main>
      <Footer />
      <SocialDock />
    </SmoothScroll>
  );
}
