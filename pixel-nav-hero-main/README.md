# Teen Gaming Hub

Sistema Web para el Monitoreo y Control del Uso Excesivo de Videojuegos en Jóvenes Adolescentes.

**Universidad Católica de Colombia**

## 🎮 Descripción del Proyecto

Teen Gaming Hub es una plataforma completa que permite a padres, docentes y estudiantes monitorear y gestionar el uso de videojuegos, promoviendo un equilibrio saludable entre el entretenimiento y las actividades académicas.

## 🚀 Tecnologías Utilizadas

### Frontend
- **Vite** - Build tool y dev server
- **TypeScript** - Tipado estático
- **React** - Biblioteca UI
- **shadcn-ui** - Componentes UI
- **Tailwind CSS** - Framework CSS
- **React Router** - Enrutamiento
- **Zod** - Validación de esquemas

### Backend
- **FastAPI** - Framework web asíncrono
- **MongoDB Atlas** - Base de datos NoSQL
- **Motor** - Driver asíncrono para MongoDB
- **JWT** - Autenticación con tokens
- **Pydantic** - Validación de datos
- **Uvicorn** - Servidor ASGI

## 📋 Características Principales

- **Autenticación**: Sistema de registro y login con roles (admin, padre, estudiante, docente)
- **Registro de Actividades**: Seguimiento diario de horas de juego y estudio
- **Configuración**: Límites personalizados y horarios permitidos
- **Encuestas**: Evaluación del impacto emocional y académico
- **Retos**: Sistema de gamificación para fomentar hábitos saludables
- **Alertas**: Notificaciones automáticas por exceso de uso
- **Reportes**: Análisis y visualización de datos con recomendaciones

## 🛠️ Instalación y Configuración

### Requisitos Previos

- Node.js 18+ y npm
- Python 3.10+
- MongoDB Atlas (o MongoDB local)

### Frontend

```bash
# Instalar dependencias
npm install

# Iniciar servidor de desarrollo
npm run dev

# Compilar para producción
npm run build
```

El frontend estará disponible en `http://localhost:8080`

### Backend

```bash
# Navegar al directorio del backend
cd back-end-Pixel-nav

# Instalar dependencias
pip install -r requirements.txt

# Configurar variables de entorno
# Crear archivo .env con:
# MONGODB_URL=mongodb+srv://...
# DATABASE_NAME=videojuegos_db
# SECRET_KEY=tu-clave-secreta
# ALGORITHM=HS256
# ACCESS_TOKEN_EXPIRE_MINUTES=30

# Inicializar base de datos
python init_db.py

# Iniciar servidor
python main.py
```

El backend estará disponible en `http://localhost:8000`

## 📚 Documentación de la API

Una vez que el backend esté corriendo, puedes acceder a:

- **Swagger UI**: `http://localhost:8000/docs`
- **ReDoc**: `http://localhost:8000/redoc`

## 👥 Roles de Usuario

- **Admin**: Acceso completo al sistema
- **Padre/Tutor**: Supervisión y configuración de hijos
- **Docente**: Seguimiento de estudiantes asignados
- **Estudiante**: Registro personal y visualización de métricas propias

## 🔐 Autenticación

La API utiliza JWT (JSON Web Tokens) para autenticación. Para acceder a endpoints protegidos:

1. Obtener token mediante `POST /auth/login`
2. Incluir el token en el header: `Authorization: Bearer <token>`

## 📝 Requisitos de Contraseña

- Mínimo 8 caracteres
- Al menos 1 mayúscula
- Al menos 1 número
- Al menos 1 símbolo especial

## 🗂️ Estructura del Proyecto

```
pixel-nav-hero/
├── back-end-Pixel-nav/     # Backend FastAPI
│   ├── routers/            # Endpoints organizados por dominio
│   ├── schemas.py          # Validación de datos
│   ├── auth.py             # Autenticación JWT
│   └── main.py             # Punto de entrada
├── src/                     # Frontend React
│   ├── components/         # Componentes React
│   ├── pages/              # Páginas de la aplicación
│   ├── hooks/              # Custom hooks
│   └── api/                # Cliente API
└── public/                 # Archivos estáticos
```

## 🧪 Desarrollo

### Scripts Disponibles

**Frontend:**
- `npm run dev` - Servidor de desarrollo
- `npm run build` - Compilar para producción
- `npm run lint` - Ejecutar linter

**Backend:**
- `python main.py` - Iniciar servidor de desarrollo
- `python init_db.py` - Inicializar base de datos
- `python test_mongodb_atlas.py` - Probar conexión a MongoDB

## 📄 Licencia

Este proyecto fue desarrollado para la Universidad Católica de Colombia.

## 👨‍💻 Contacto

**Email**: marojas55@ucatolica.edu.co

---

**Versión**: 1.0.0
