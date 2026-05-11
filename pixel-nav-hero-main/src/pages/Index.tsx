import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { HeroSection } from "@/components/HeroSection";
import { ContentSection } from "@/components/ContentSection";
import { AuthModal } from "@/components/AuthModal";
import { DemoModal } from "@/components/DemoModal";
import { Footer } from "@/components/Footer";
import { Dashboard } from "./Dashboard";
import heroBg from "@/assets/hero-bg.png";

const Index = () => {
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userData, setUserData] = useState({ username: "", email: "" });

  const handleAuthSuccess = (data: { username: string; email: string }) => {
    setUserData(data);
    setIsLoggedIn(true);
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setUserData({ username: "", email: "" });
  };

  if (isLoggedIn) {
    return <Dashboard username={userData.username} email={userData.email} onLogout={handleLogout} />;
  }

  return (
    <div
      className="min-h-screen"
      style={{
        backgroundImage: `url(${heroBg})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundAttachment: "fixed",
      }}
    >
      <Navbar onLoginClick={() => setIsAuthModalOpen(true)} />
      
      <HeroSection 
        onComenzarClick={() => setIsAuthModalOpen(true)}
        onVerDemoClick={() => setIsDemoModalOpen(true)}
      />

      <ContentSection id="community" title="COMMUNITY">
        <div className="space-y-4 text-foreground max-w-4xl mx-auto">
          <p className="text-lg leading-relaxed">
            En nuestra comunidad, nos esforzamos por crear un espacio inclusivo y respetuoso donde padres, educadores y jóvenes puedan compartir experiencias y aprender juntos sobre el impacto de los videojuegos. Nos apoyamos mutuamente para encontrar formas de disfrutar de los videojuegos de manera segura y equilibrada. Te invitamos a unirte a nuestras discusiones, compartir tus inquietudes y contribuir con tus ideas sobre cómo regular el uso de videojuegos de manera efectiva. ¡Juntos podemos fomentar un entorno digital positivo!
          </p>
        </div>
      </ContentSection>

      <ContentSection id="contact" title="CONTACT">
        <div className="space-y-4 text-foreground max-w-4xl mx-auto">
          <p className="text-lg leading-relaxed">
            Si tienes alguna pregunta, duda o sugerencia sobre el contenido de nuestro sitio web, no dudes en ponerte en contacto con nosotros. Estamos aquí para ayudarte a entender mejor la regulación del uso de videojuegos en adolescentes y proporcionar recursos educativos que fomenten un entorno digital saludable. Puedes enviarnos un correo electrónico a <a href="mailto:contact@teengaming.com" className="text-primary hover:underline">contact@teengaming.com</a> o usar el formulario de contacto en esta página. ¡Esperamos tu mensaje!
          </p>
        </div>
      </ContentSection>

      <ContentSection id="about" title="ABOUT">
        <div className="space-y-4 text-foreground max-w-4xl mx-auto">
          <p className="text-lg leading-relaxed">
            En nuestro sitio, nos dedicamos a promover el uso responsable de los videojuegos entre los adolescentes. Creemos que los videojuegos pueden ser una herramienta educativa y recreativa valiosa, pero también reconocemos la importancia de regular su consumo para garantizar el bienestar emocional, físico y social de los jóvenes. Nuestro objetivo es proporcionar información basada en investigaciones, guías prácticas para padres y consejos sobre cómo equilibrar la diversión digital con otras actividades esenciales para un desarrollo saludable.
          </p>
        </div>
      </ContentSection>

      <Footer />
      
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />
      
      <DemoModal
        isOpen={isDemoModalOpen}
        onClose={() => setIsDemoModalOpen(false)}
      />
    </div>
  );
};

export default Index;
