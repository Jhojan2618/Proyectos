import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import apiClient from "@/api/client";

interface VerificarOTPModalProps {
  email: string;
  onClose: () => void;
  onVerificado: () => void;
}

export const VerificarOTPModal = ({ email, onClose, onVerificado }: VerificarOTPModalProps) => {
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [reenviando, setReenviando] = useState(false);
  const { toast } = useToast();

  const handleVerificar = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (otp.length !== 6) {
      toast({
        title: "Código inválido",
        description: "El código OTP debe tener 6 dígitos",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      await apiClient.post("/auth/verificar-otp", { otp });
      onVerificado();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Código OTP inválido o expirado",
        variant: "destructive",
      });
      setOtp("");
    } finally {
      setLoading(false);
    }
  };

  const handleReenviar = async () => {
    setReenviando(true);
    try {
      await apiClient.post("/auth/enviar-otp");
      toast({
        title: "Código reenviado",
        description: `Se ha enviado un nuevo código OTP a ${email}`,
      });
      setOtp("");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Error al reenviar el código",
        variant: "destructive",
      });
    } finally {
      setReenviando(false);
    }
  };

  const handleOtpChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, "").slice(0, 6);
    setOtp(value);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-fade-in">
      <div className="glass-effect rounded-lg max-w-md w-full p-6 relative pixel-border animate-scale-in">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-foreground hover:text-primary transition-colors"
        >
          <X size={24} />
        </button>

        <h2 className="text-3xl font-bold text-primary mb-2 text-center">
          Verificar Email
        </h2>
        <p className="text-muted-foreground text-center mb-6">
          Ingresa el código de 6 dígitos que enviamos a
          <br />
          <strong className="text-foreground">{email}</strong>
        </p>

        <form onSubmit={handleVerificar} className="space-y-4">
          <div>
            <Label htmlFor="otp" className="text-foreground">
              CÓDIGO OTP
            </Label>
            <Input
              id="otp"
              type="text"
              inputMode="numeric"
              value={otp}
              onChange={handleOtpChange}
              className="mt-1 bg-secondary text-foreground border-border pixel-border text-center text-2xl tracking-widest font-mono"
              placeholder="000000"
              maxLength={6}
              autoFocus
            />
            <p className="text-xs text-muted-foreground mt-2">
              El código expira en 10 minutos
            </p>
          </div>

          <Button
            type="submit"
            disabled={loading || otp.length !== 6}
            className="w-full pixel-border bg-primary text-primary-foreground hover:bg-primary/90 font-bold disabled:opacity-50"
          >
            {loading ? "Verificando..." : "Verificar Código"}
          </Button>

          <div className="text-center">
            <button
              type="button"
              onClick={handleReenviar}
              disabled={reenviando}
              className="text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              {reenviando ? "Reenviando..." : "¿No recibiste el código? Reenviar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

