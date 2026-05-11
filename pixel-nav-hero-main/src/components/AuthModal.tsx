import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { z } from "zod";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess: (userData: { username: string; email: string }) => void;
}

const loginSchema = z.object({
  email: z.string().email("Email inválido"),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres"),
});

const passwordSchema = z.string()
  .min(8, "La contraseña debe tener al menos 8 caracteres")
  .refine((val) => /[A-Z]/.test(val), "La contraseña debe contener al menos una mayúscula")
  .refine((val) => /[0-9]/.test(val), "La contraseña debe contener al menos un número")
  .refine((val) => /[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/.test(val), "La contraseña debe contener al menos un símbolo especial");

const registerSchema = loginSchema.extend({
  username: z.string().min(2, "El nombre debe tener al menos 2 caracteres").max(100, "Máximo 100 caracteres"),
  confirmPassword: z.string(),
  rol: z.enum(["padre", "estudiante", "docente"]),
  edad: z.number().min(12).max(100).optional(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Las contraseñas no coinciden",
  path: ["confirmPassword"],
}).refine((data) => {
  if (data.rol === "estudiante") {
    return data.edad !== undefined && data.edad !== null;
  }
  return true;
}, {
  message: "Los estudiantes deben proporcionar su edad",
  path: ["edad"],
}).refine((data) => passwordSchema.safeParse(data.password).success, {
  message: "La contraseña debe tener al menos 8 caracteres, 1 mayúscula, 1 número y 1 símbolo especial",
  path: ["password"],
});

export const AuthModal = ({ isOpen, onClose, onAuthSuccess }: AuthModalProps) => {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    rol: "estudiante" as const,
    edad: "" as string | number,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { toast } = useToast();
  const { login, register, loading, error: authError } = useAuth();

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    try {
      if (isLogin) {
        const result = loginSchema.parse({
          email: formData.email,
          password: formData.password,
        });
        
        const response = await login({
          email: formData.email,
          password: formData.password,
        });
        
        toast({
          title: "¡Bienvenido de vuelta!",
          description: "Has iniciado sesión correctamente",
        });
        
        onAuthSuccess({
          username: response.usuario.nombre || response.usuario.username || formData.email.split("@")[0],
          email: response.usuario.email,
        });
        onClose();
      } else {
        const result = registerSchema.parse({
          ...formData,
          edad: formData.rol === "estudiante" ? Number(formData.edad) : undefined,
        });
        
        const response = await register({
          email: formData.email,
          password: formData.password,
          username: formData.username,
          rol: formData.rol,
          edad: formData.rol === "estudiante" ? Number(formData.edad) : undefined,
        });
        
        toast({
          title: "¡Cuenta creada!",
          description: response.mensaje || "Se ha enviado un email de verificación a tu correo",
          duration: 5000,
        });
        
        // Cerrar el modal y mostrar mensaje de verificación
        onClose();
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        error.errors.forEach((err) => {
          if (err.path[0]) {
            newErrors[err.path[0] as string] = err.message;
          }
        });
        setErrors(newErrors);
      } else {
        const errorMessage = error instanceof Error ? error.message : "Error en autenticación";
        toast({
          title: "Error",
          description: errorMessage,
          variant: "destructive",
        });
      }
    }
  };

  const handleInputChange = (field: string, value: string | number) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Limpiar error del campo al escribir
    if (errors[field]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-fade-in">
      <div className="glass-effect rounded-lg max-w-md w-full p-6 relative pixel-border animate-scale-in">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-foreground hover:text-primary transition-colors"
        >
          <X size={24} />
        </button>

        {/* Title */}
        <h2 className="text-3xl font-bold text-primary mb-6 text-center">
          {isLogin ? "INICIAR SESIÓN" : "REGISTRARSE"}
        </h2>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
        {!isLogin && (
            <>
              <div>
                <Label htmlFor="username" className="text-foreground">
                  NOMBRE DE USUARIO
                </Label>
                <Input
                  id="username"
                  type="text"
                  value={formData.username}
                  onChange={(e) => handleInputChange("username", e.target.value)}
                  className="mt-1 bg-secondary text-foreground border-border pixel-border"
                  placeholder="jugador123"
                />
                {errors.username && (
                  <p className="text-destructive text-sm mt-1">{errors.username}</p>
                )}
              </div>
              <div>
                <Label htmlFor="rol" className="text-foreground">
                  TIPO DE USUARIO
                </Label>
                <select
                  id="rol"
                  value={formData.rol}
                  onChange={(e) => {
                    handleInputChange("rol", e.target.value);
                    if (e.target.value !== "estudiante") {
                      setFormData((prev) => ({ ...prev, edad: "" }));
                    }
                  }}
                  className="mt-1 w-full bg-secondary text-foreground border border-border pixel-border px-3 py-2 rounded"
                >
                  <option value="estudiante">Estudiante</option>
                  <option value="padre">Padre/Tutor</option>
                  <option value="docente">Docente</option>
                </select>
              </div>
              {formData.rol === "estudiante" && (
                <div>
                  <Label htmlFor="edad" className="text-foreground">
                    EDAD
                  </Label>
                  <Input
                    id="edad"
                    type="number"
                    min="12"
                    max="100"
                    value={formData.edad}
                    onChange={(e) => handleInputChange("edad", e.target.value)}
                    className="mt-1 bg-secondary text-foreground border-border pixel-border"
                    placeholder="15"
                  />
                  {errors.edad && (
                    <p className="text-destructive text-sm mt-1">{errors.edad}</p>
                  )}
                </div>
              )}
            </>
          )}

          <div>
            <Label htmlFor="email" className="text-foreground">
              EMAIL
            </Label>
            <Input
              id="email"
              type="email"
              value={formData.email}
              onChange={(e) => handleInputChange("email", e.target.value)}
              className="mt-1 bg-secondary text-foreground border-border pixel-border"
              placeholder="tu@email.com"
            />
            {errors.email && (
              <p className="text-destructive text-sm mt-1">{errors.email}</p>
            )}
          </div>

          <div>
            <Label htmlFor="password" className="text-foreground">
              CONTRASEÑA
            </Label>
            <Input
              id="password"
              type="password"
              value={formData.password}
              onChange={(e) => handleInputChange("password", e.target.value)}
              className="mt-1 bg-secondary text-foreground border-border pixel-border"
              placeholder="••••••••"
            />
            {errors.password && (
              <p className="text-destructive text-sm mt-1">{errors.password}</p>
            )}
          </div>

          {!isLogin && (
            <div>
              <Label htmlFor="confirmPassword" className="text-foreground">
                CONFIRMAR CONTRASEÑA
              </Label>
              <Input
                id="confirmPassword"
                type="password"
                value={formData.confirmPassword}
                onChange={(e) => handleInputChange("confirmPassword", e.target.value)}
                className="mt-1 bg-secondary text-foreground border-border pixel-border"
                placeholder="••••••••"
              />
              {errors.confirmPassword && (
                <p className="text-destructive text-sm mt-1">{errors.confirmPassword}</p>
              )}
            </div>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="w-full pixel-border bg-primary text-primary-foreground hover:bg-primary/90 font-bold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Procesando..." : isLogin ? "ENTRAR" : "CREAR CUENTA"}
          </Button>
        </form>

        {/* Toggle between login/register */}
        <div className="mt-4 text-center">
          <button
            onClick={() => {
              setIsLogin(!isLogin);
              setErrors({});
              setFormData({
                username: "",
                email: "",
                password: "",
                confirmPassword: "",
                rol: "estudiante",
                edad: "",
              });
            }}
            className="text-muted-foreground hover:text-primary transition-colors"
          >
            {isLogin ? "¿No tienes cuenta? Regístrate" : "¿Ya tienes cuenta? Inicia sesión"}
          </button>
        </div>
      </div>
    </div>
  );
};
