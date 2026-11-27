### Stack tecnológico obligatorio
- **Lenguaje (frontend y backend):** TypeScript (`tsc --strict`)
- **Frontend:** React + Vite + Recharts
- **Backend:** Bun (`Bun.serve`)
- **Gestión de paquetes:** Bun (`bun.lock`)
- **Base de datos:** SQLite (`bun:sqlite`)
- **Acceso a datos y migraciones:** Drizzle ORM + Drizzle Kit para esquema, CRUD y migraciones; SQL explícito y parametrizado para reportes complejos, agregaciones y triggers
- **Validación:** Zod
- **Pruebas:** `bun:test` únicamente para pruebas unitarias y de API esenciales
- **Exportación de reportes:** HTML, CSV, TXT y SVG
- **Empaquetado final:** `bun build --compile`
- **Control de versiones:** Git + GitHub

### Reglas de ejecución, orquestación y ahorro de consumo
1. **Prioriza construir:** Enfócate en implementar funcionalidad real, estructura limpia y avances tangibles. Evita suites de pruebas complejas, E2E pesadas o sobreingeniería no solicitada.
2. **Orquestación y uso de modelos:** Tú lleva la arquitectura, planificación, coordinación y revisión final. Delega la escritura de código, exploración y tareas acotadas a subagentes usando modelos económicos o gratuitos de OpenCode para ahorrar consumo: prioriza **GPT Terra**, **GPT Luna**, o los modelos gratuitos **MiMo** y **DeepSeek** (usa únicamente estos modelos para los subagentes de código y tareas operativas).
3. **Avance disciplinado:** Mantén el código compatible con `tsc --strict`, haz commits claros en Git cuando completes hitos funcionales y valida pronto el flujo de `bun:sqlite` + Drizzle + `bun build --compile`.

Empieza revisando el estado actual del repositorio, proponiendo la estructura base del proyecto y ejecutando los primeros pasos de inicialización e instalación de dependencias delegando las tareas operativas a subagentes.
