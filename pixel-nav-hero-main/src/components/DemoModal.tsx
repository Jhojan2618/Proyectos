import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  BarChart3,
  Calendar,
  Bell,
  Settings,
  Trophy,
  FileText,
} from "lucide-react";

interface DemoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DemoModal = ({ isOpen, onClose }: DemoModalProps) => {
  if (!isOpen) return null;

  // Representaciones visuales de las secciones del dashboard
  const demoSections = [
    {
      id: 1,
      title: "Overview & Estadísticas",
      icon: BarChart3,
      description: "Visualiza tus métricas de juego y estudio",
      color: "bg-blue-500/20 border-blue-500",
      content: (
        <div className="space-y-2">
          <div className="h-4 bg-blue-500/30 rounded w-3/4"></div>
          <div className="h-4 bg-blue-500/30 rounded w-1/2"></div>
          <div className="h-20 bg-blue-500/20 rounded mt-4 flex items-center justify-center">
            <BarChart3 className="h-8 w-8 text-blue-500" />
          </div>
        </div>
      ),
    },
    {
      id: 2,
      title: "Registro de Hábitos",
      icon: Calendar,
      description: "Registra tus horas diarias",
      color: "bg-green-500/20 border-green-500",
      content: (
        <div className="space-y-2">
          <div className="h-4 bg-green-500/30 rounded w-full"></div>
          <div className="h-4 bg-green-500/30 rounded w-2/3"></div>
          <div className="h-20 bg-green-500/20 rounded mt-4 flex items-center justify-center">
            <Calendar className="h-8 w-8 text-green-500" />
          </div>
        </div>
      ),
    },
    {
      id: 3,
      title: "Alertas & Notificaciones",
      icon: Bell,
      description: "Mantente informado de tu actividad",
      color: "bg-orange-500/20 border-orange-500",
      content: (
        <div className="space-y-2">
          <div className="h-4 bg-orange-500/30 rounded w-4/5"></div>
          <div className="h-4 bg-orange-500/30 rounded w-3/5"></div>
          <div className="h-20 bg-orange-500/20 rounded mt-4 flex items-center justify-center">
            <Bell className="h-8 w-8 text-orange-500" />
          </div>
        </div>
      ),
    },
    {
      id: 4,
      title: "Encuestas & Retos",
      icon: Trophy,
      description: "Participa en encuestas y retos",
      color: "bg-purple-500/20 border-purple-500",
      content: (
        <div className="space-y-2">
          <div className="h-4 bg-purple-500/30 rounded w-full"></div>
          <div className="h-4 bg-purple-500/30 rounded w-1/2"></div>
          <div className="h-20 bg-purple-500/20 rounded mt-4 flex items-center justify-center">
            <Trophy className="h-8 w-8 text-purple-500" />
          </div>
        </div>
      ),
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-fade-in">
      <div className="glass-effect rounded-lg max-w-4xl w-full p-6 relative pixel-border animate-scale-in max-h-[90vh] overflow-y-auto">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-foreground hover:text-primary transition-colors z-10"
        >
          <X size={24} />
        </button>

        {/* Title */}
        <div className="mb-6">
          <h2 className="text-3xl font-bold text-primary mb-2 text-center">
            DEMO DEL DASHBOARD
          </h2>
          <p className="text-muted-foreground text-center">
            Explora las diferentes secciones de nuestra plataforma
          </p>
        </div>

        {/* Grid 2x2 */}
        <div className="grid grid-cols-2 gap-4">
          {demoSections.map((section) => {
            const Icon = section.icon;
            return (
              <Card
                key={section.id}
                className={`glass-effect pixel-border ${section.color} cursor-default`}
              >
                <CardContent className="p-6">
                  <div className="flex items-center gap-3 mb-3">
                    <div className={`p-2 rounded ${section.color.replace('/20', '/30')}`}>
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <h3 className="font-bold text-lg text-foreground">
                      {section.title}
                    </h3>
                  </div>
                  <p className="text-sm text-muted-foreground mb-4">
                    {section.description}
                  </p>
                  <div className="pointer-events-none select-none">
                    {section.content}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Footer */}
        <div className="mt-6 text-center">
          <p className="text-sm text-muted-foreground mb-4">
            Estas son solo vistas previas. Regístrate para acceder a todas las funcionalidades.
          </p>
          <Button
            onClick={onClose}
            className="pixel-border bg-primary text-primary-foreground hover:bg-primary/90"
          >
            Cerrar Demo
          </Button>
        </div>
      </div>
    </div>
  );
};

