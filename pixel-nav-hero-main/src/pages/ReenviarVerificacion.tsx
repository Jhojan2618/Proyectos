import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import apiClient from "@/api/client";

export const ReenviarVerificacion = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Enviar email como query parameter
      await apiClient.post(`/auth/reenviar-verificacion?email=${encodeURIComponent(email)}`, {});

      toast({
        title: "Email enviado",
        description: "Se ha enviado un nuevo email de verificación",
      });

      setTimeout(() => {
        navigate("/");
      }, 2000);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Error al reenviar el email",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md w-full pixel-border bg-secondary p-8 rounded-lg">
        <h1 className="text-2xl font-bold text-primary mb-6 text-center">
          Reenviar Email de Verificación
        </h1>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="email" className="text-foreground">
              EMAIL
            </Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 bg-background text-foreground border-border pixel-border"
              placeholder="tu@email.com"
              required
            />
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full pixel-border bg-primary text-primary-foreground hover:bg-primary/90 font-bold disabled:opacity-50"
          >
            {loading ? "Enviando..." : "Reenviar Email"}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => navigate("/")}
            className="w-full pixel-border"
          >
            Volver al Login
          </Button>
        </form>
      </div>
    </div>
  );
};

