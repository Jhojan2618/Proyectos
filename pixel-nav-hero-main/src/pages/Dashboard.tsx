import { useState, useEffect } from "react";
import apiClient from "@/api/client";
import {
  Home,
  LogOut,
  BarChart3,
  Trophy,
  Calendar,
  FileText,
  Bell,
  Settings,
  Users,
} from "lucide-react";
import { VerificacionAlerta } from "@/components/VerificacionAlerta";
import { AlertasSection } from "@/components/AlertasSection";
import { OverviewSection } from "@/components/OverviewSection";
import { UsuariosSection } from "@/components/UsuariosSection";
import { HijosSection } from "@/components/HijosSection";
import { RegistroHabitosSection } from "@/components/RegistroHabitosSection";
import { ConfiguracionSection } from "@/components/ConfiguracionSection";
import { EncuestasSection } from "@/components/EncuestasSection";
import { AgendaRetosSection } from "@/components/AgendaRetosSection";
import { Badge } from "@/components/ui/badge";
import heroBg from "@/assets/hero-bg.png";
import logoControl from "@/assets/control_logo.png";

interface DashboardProps {
  username: string;
  email?: string;
  onLogout: () => void;
}


const AppSidebar = ({ 
  onLogout, 
  activeSection, 
  setActiveSection,
  usuarioActual
}: { 
  onLogout: () => void;
  activeSection: string;
  setActiveSection: (section: string) => void;
  usuarioActual: any;
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const menuItems = [
    { id: "overview", title: "Overview", icon: Home },
    // Solo mostrar notificaciones si NO es padre ni docente
    ...(usuarioActual?.rol !== "padre" && usuarioActual?.rol !== "docente"
      ? [{ id: "notifications", title: "Notificaciones", icon: Bell }]
      : []),
    // Solo mostrar registro de hábitos si NO es padre ni docente
    ...(usuarioActual?.rol !== "padre" && usuarioActual?.rol !== "docente"
      ? [{ id: "habits", title: "Registro de hábitos", icon: FileText }]
      : []),
    // Solo mostrar encuesta emocional si NO es padre
    ...(usuarioActual?.rol !== "padre"
      ? [{ id: "survey", title: "Encuesta emocional", icon: Trophy }]
      : []),
    // Solo mostrar configuración si NO es estudiante
    ...(usuarioActual?.rol !== "estudiante"
      ? [{ id: "settings", title: "Configuración", icon: Settings }]
      : []),
    // Solo mostrar usuarios si es admin
    ...(usuarioActual?.rol === "admin"
      ? [{ id: "usuarios", title: "Usuarios", icon: Users }]
      : []),
    // Solo mostrar hijos si es padre
    ...(usuarioActual?.rol === "padre"
      ? [{ id: "hijos", title: "Mis Hijos", icon: Users }]
      : []),
    // Solo mostrar agenda y retos si NO es padre
    ...(usuarioActual?.rol !== "padre"
      ? [{ id: "agenda", title: "Agenda y retos", icon: Calendar }]
      : []),
    // Secciones pendientes de implementar
    // { id: "metrics", title: "Métricas", icon: BarChart3 },
  ];

  return (
    <div
      className={`${isCollapsed ? "w-14" : "w-60"} bg-[#1a1a2e] flex flex-col h-screen border-r border-gray-700 transition-all duration-300`}
    >
      <div className="p-4 flex-1 flex flex-col">
        {/* Logo */}
        {!isCollapsed && (
          <div className="flex justify-center mb-8">
            <img src={logoControl} alt="Logo" className="h-12 w-12" />
          </div>
        )}

        {/* Menu */}
        <div className="flex-1">
          {!isCollapsed && (
            <h2 className="text-white font-bold text-sm mb-4">MENÚ PRINCIPAL</h2>
          )}

          <div className="space-y-2">
            {menuItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-center space-x-3 px-3 py-2 rounded-md text-left transition-colors ${
                  activeSection === item.id
                    ? "bg-yellow-400 text-black"
                    : "text-white hover:bg-blue-600/20"
                }`}
              >
                <item.icon className="h-4 w-4 flex-shrink-0" />
                {!isCollapsed && (
                  <span className="font-medium">{item.title}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Logout */}
        <div className="mt-auto">
          <button
            onClick={onLogout}
            className="w-full flex items-center space-x-3 px-3 py-2 rounded-md text-red-400 hover:bg-red-500/20 transition-colors"
          >
            <LogOut className="h-4 w-4 flex-shrink-0" />
            {!isCollapsed && <span className="font-medium">Cerrar sesión</span>}
          </button>
        </div>
      </div>
    </div>
  );
};

export const Dashboard = ({ username, onLogout }: DashboardProps) => {
  const [activeSection, setActiveSection] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [usuario, setUsuario] = useState<any>(null);
  const [hijoSeleccionado, setHijoSeleccionado] = useState<string | null>(null);

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        // Obtener datos del usuario desde el backend
        const userResponse = await apiClient.get("/auth/me");
        setUsuario(userResponse);
      } catch (error: any) {
        console.error("Error al obtener datos del usuario:", error);
        // Si hay error de autenticación, no mostrar datos
        if (error.message?.includes("401") || error.message?.includes("403")) {
          console.log("Usuario no autenticado");
        }
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, []);

  const handleVerificado = async () => {
    // Refrescar datos del usuario después de verificación
    try {
      const userResponse = await apiClient.get("/auth/me");
      setUsuario(userResponse);
    } catch (error) {
      console.error("Error al actualizar datos del usuario");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#1a1a2e]">
        <div className="text-center">
          <div className="animate-spin h-12 w-12 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-foreground">Cargando dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex w-full"
      style={{
        backgroundImage: `url(${heroBg})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        backgroundAttachment: "fixed",
      }}
    >
      <AppSidebar 
        onLogout={onLogout} 
        activeSection={activeSection}
        setActiveSection={setActiveSection}
        usuarioActual={usuario}
      />

      <div className="flex-1 flex flex-col">
        {/* Header */}
        <header
          className="h-16 flex items-center border-b border-border px-6 gap-4"
          style={{ backgroundColor: "#26253D" }}
        >
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-primary">
              ¡Hola, {username}!
            </h1>
          </div>
          {usuario && (
            <div className="flex items-center gap-3">
              <Badge
                variant={
                  usuario.rol === "admin"
                    ? "destructive"
                    : usuario.rol === "docente"
                    ? "default"
                    : usuario.rol === "padre"
                    ? "secondary"
                    : "outline"
                }
                className="text-sm px-3 py-1"
              >
                {usuario.rol === "admin" && "👑"}
                {usuario.rol === "docente" && "🎓"}
                {usuario.rol === "padre" && "👨‍👩‍👧"}
                {usuario.rol === "estudiante" && "👤"}
                {" "}
                {usuario.rol?.toUpperCase() || "USUARIO"}
              </Badge>
            </div>
          )}
        </header>

        {/* Main Content */}
        <main className="flex-1 p-6 overflow-auto bg-transparent">
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Alerta de verificación */}
            {usuario && usuario.verificado === false && (
              <VerificacionAlerta
                email={usuario.email || ""}
                onVerificado={handleVerificado}
              />
            )}

            {/* Renderizar sección activa */}
            {activeSection === "overview" && (
              <OverviewSection 
                usuarioId={usuario?.rol === "padre" ? hijoSeleccionado : undefined}
                usuarioRol={usuario?.rol}
              />
            )}

            {activeSection === "notifications" && usuario && (
              <AlertasSection 
                usuarioRol={usuario.rol} 
                usuarioId={usuario.id}
                hijoId={usuario?.rol === "padre" ? hijoSeleccionado : undefined}
              />
            )}

            {activeSection === "habits" && usuario && (
              <RegistroHabitosSection usuarioId={usuario.id} />
            )}

            {activeSection === "survey" && usuario && (
              <EncuestasSection usuarioRol={usuario.rol} />
            )}

            {activeSection === "settings" && usuario && usuario.rol !== "estudiante" && (
              <ConfiguracionSection usuarioId={usuario.id} usuarioRol={usuario.rol} />
            )}

            {activeSection === "agenda" && usuario && (
              <AgendaRetosSection usuarioRol={usuario.rol} />
            )}

            {activeSection === "usuarios" && usuario?.rol === "admin" && <UsuariosSection />}

            {activeSection === "hijos" && usuario?.rol === "padre" && (
              <HijosSection 
                onHijoSeleccionado={(hijoId) => {
                  setHijoSeleccionado(hijoId);
                  setActiveSection("overview");
                }}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
