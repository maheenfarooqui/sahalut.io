import Navbar from "../../components/layout/Navbar";
import Footer from "../../components/layout/Footer";
import Hero from "./Hero";
import Categories from "./Categories";
import Features from "./Features";
import Steps from "./Steps";
import TrackSection from "./TrackSection";

export default function LandingPage() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <Categories />
        <Features />
        <Steps />
        <TrackSection />
      </main>
      <Footer />
    </>
  );
}
