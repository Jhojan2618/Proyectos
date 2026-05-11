import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AlertCircle, Mail } from "lucide-react";
import { VerificarOTPModal } from "./VerificarOTPModal";
import { useToast } from "@/hooks/use-toast";
import apiClient from "@/api/client";

interface VerificacionAlertaProps {
  email: string;
  onVerificado: () => void;
}

export const VerificacionAlerta = ({ email, onVerificado }: VerificacionAlertaProps) => {
  const [mostrarModal, setMostrarModal] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const { toast } = useToast();

  const enviarOTP = async () => {
    setEnviando(true);
    try {
      await apiClient.post("/auth/enviar-otp");
      toast({
        title: "Código enviado",
        description: `Se ha enviado un código OTP a ${email}`,
      });
      setMostrarModal(true);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Error al enviar el código OTP",
        variant: "destructive",
      });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <Alert className="mb-4 border-yellow-500 bg-yellow-500/10 pixel-border">
        <AlertCircle className="h-4 w-4 text-yellow-500" />
        <AlertTitle className="text-yellow-500 font-bold">
          Verificación de Email Requerida
        </AlertTitle>
        <AlertDescription className="text-foreground">
          <p className="mb-3">
            Tu cuenta no ha sido verificada. Por favor verifica tu email para acceder a todas las funcionalidades.
          </p>
          <div className="flex gap-2">
            <Button
              onClick={enviarOTP}
              disabled={enviando}
              className="pixel-border bg-primary text-primary-foreground hover:bg-primary/90"
              size="sm"
            >
              <Mail className="h-4 w-4 mr-2" />
              {enviando ? "Enviando..." : "Enviar Código OTP"}
            </Button>
          </div>
        </AlertDescription>
      </Alert>

      {mostrarModal && (
        <VerificarOTPModal
          email={email}
          onClose={() => setMostrarModal(false)}
          onVerificado={() => {
            setMostrarModal(false);
            onVerificado();
            toast({
              title: "¡Cuenta verificada!",
              description: "Tu email ha sido verificado exitosamente",
            });
          }}
        />
      )}
    </>
  );
};

