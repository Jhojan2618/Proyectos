import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import apiClient from "@/api/client";

export const VerificarEmail = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [estado, setEstado] = useState<"verificando" | "exitoso" | "error">("verificando");
  const [mensaje, setMensaje] = useState("Verificando tu cuenta...");
  const token = searchParams.get("token");

  useEffect(() => {
    const verificarEmail = async () => {
      if (!token) {
        setEstado("error");
        setMensaje("Token de verificación no válido");
        return;
      }

      try {
        const response = await apiClient.get<{ mensaje: string }>(
          `/auth/verificar-email?token=${token}`
        );
        
        setEstado("exitoso");
        setMensaje(response.mensaje || "¡Tu cuenta ha sido verificada exitosamente!");
        
        // Redirigir al login después de 3 segundos
        setTimeout(() => {
          navigate("/");
        }, 3000);
      } catch (error: any) {
        setEstado("error");
        setMensaje(
          error.message || "Error al verificar el email. El token puede haber expirado."
        );
      }
    };

    verificarEmail();
  }, [token, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md w-full pixel-border bg-secondary p-8 rounded-lg text-center">
        {estado === "verificando" && (
          <>
            <div className="mb-4">
              <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary mx-auto"></div>
            </div>
            <h1 className="text-2xl font-bold text-primary mb-4">Verificando tu cuenta...</h1>
            <p className="text-muted-foreground">{mensaje}</p>
          </>
        )}

        {estado === "exitoso" && (
          <>
            <div className="mb-4">
              <div className="text-6xl mb-4">✅</div>
            </div>
            <h1 className="text-2xl font-bold text-primary mb-4">¡Cuenta Verificada!</h1>
            <p className="text-muted-foreground mb-6">{mensaje}</p>
            <p className="text-sm text-muted-foreground mb-4">
              Serás redirigido al login en unos segundos...
            </p>
            <Button
              onClick={() => navigate("/")}
              className="pixel-border bg-primary text-primary-foreground hover:bg-primary/90"
            >
              Ir al Login
            </Button>
          </>
        )}

        {estado === "error" && (
          <>
            <div className="mb-4">
              <div className="text-6xl mb-4">❌</div>
            </div>
            <h1 className="text-2xl font-bold text-destructive mb-4">Error de Verificación</h1>
            <p className="text-muted-foreground mb-6">{mensaje}</p>
            <div className="space-y-2">
              <Button
                onClick={() => navigate("/")}
                className="w-full pixel-border bg-primary text-primary-foreground hover:bg-primary/90"
              >
                Ir al Login
              </Button>
              <Button
                onClick={() => navigate("/reenviar-verificacion")}
                variant="outline"
                className="w-full pixel-border"
              >
                Reenviar Email de Verificación
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

