"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";

const spanish: Record<string, string> = {
  "Entry uses your device time zone.":
    "La fecha y hora se introducen en la zona horaria de tu dispositivo.",
  "Archive quote": "Archivar presupuesto",
  "Archiving hides this quote from active lists and keeps every version and its history.":
    "Al archivar, el presupuesto se oculta de las listas activas y se conservan todas sus versiones y su historial.",
  "Save a non-zero draft with a valid expiry date before recording delivery.":
    "Guarda un borrador con importe mayor a cero y vigencia válida antes de registrar la entrega.",
  "Approve the current proposal before creating a job or recording a deposit.":
    "La propuesta vigente debe estar aprobada antes de crear un trabajo o registrar un anticipo.",
  "Add a comment to explain the requested changes.":
    "Añade un comentario para explicar los cambios solicitados.",
  "Add a reference describing how the proposal was delivered.":
    "Añade una referencia que describa cómo se entregó la propuesta.",
  "Another owner must review removal of your own access.":
    "Otro dueño debe revisar la retirada de tu propio acceso.",
  "A different owner must review this discount before delivery.":
    "Un dueño distinto debe revisar este descuento antes de la entrega.",
  "Authenticator setup could not be started.":
    "No se pudo iniciar la configuración del autenticador.",
  "Authenticator could not be removed.": "No se pudo retirar el autenticador.",
  "Password could not be updated.": "No se pudo actualizar la contraseña.",
  "This perspective is being prepared in another tab. Please retry.":
    "Esta perspectiva se está preparando en otra pestaña. Reintenta.",
  "This perspective session is unavailable. Reset your demo to create a fresh one.":
    "La sesión de esta perspectiva no está disponible. Reinicia tu demo para crear una nueva.",
  "This demo perspective could not be reserved.":
    "No se pudo reservar esta perspectiva demo.",
  "This demo perspective could not be authenticated. Please retry after a minute.":
    "No se pudo autenticar esta perspectiva demo. Reintenta en un minuto.",
  "Switch to the customer perspective to approve, reject or request changes.":
    "Cambia a la perspectiva de cliente para aprobar, rechazar o solicitar cambios.",
  "Only the authenticated customer can approve, reject or request changes.":
    "Solo el cliente autenticado puede aprobar, rechazar o solicitar cambios.",
  "Discount review requires another owner account.":
    "La revisión del descuento requiere otra cuenta de dueño.",
  "Demo perspective": "Perspectiva demo",
  "Save or discard your draft before switching perspectives.":
    "Guarda o descarta tu borrador antes de cambiar de perspectiva.",
  "Business owner": "Dueño del negocio",
  "Independent owner reviewer": "Dueño revisor independiente",
  "Switching perspective…": "Cambiando perspectiva…",
  "The verification code was not accepted.":
    "No se aceptó el código de verificación.",
  "Recent two-step verification is required.":
    "Se requiere una verificación reciente en dos pasos. Abre la verificación en dos pasos desde Configuración.",
  Website: "Sitio web",
  Referral: "Recomendación",
  Other: "Otro",
  Active: "Activo",
  Material: "Material",
  Permissions: "Permisos",
  "Check your email to confirm your account, then sign in and accept this invitation.":
    "Revisa tu correo para confirmar la cuenta. Después inicia sesión y acepta la invitación.",
  "Unable to sign in. Check your credentials and email confirmation.":
    "No se pudo iniciar sesión. Revisa tus credenciales y la confirmación del correo.",
  "The request limit has been reached. Please retry later.":
    "Se alcanzó el límite de solicitudes. Reintenta más tarde.",
  "The record is unavailable or you do not have access.":
    "El registro no está disponible o no tienes acceso.",
  "The submitted data does not meet the business rules.":
    "Los datos no cumplen las reglas del negocio.",
  "The operation could not be confirmed. Please retry.":
    "No se pudo confirmar la operación. Reintenta.",
  "Business not found or public requests are not configured.":
    "No se encontró el negocio o las solicitudes públicas no están configuradas.",
  "If registration is available, follow the confirmation email. Access still requires an invitation.":
    "Si el registro está disponible, sigue las instrucciones del correo de confirmación. El acceso requiere una invitación.",
  "If the account is eligible, recovery instructions will be sent.":
    "Si la cuenta reúne los requisitos, se enviarán instrucciones de recuperación.",
  "Image must be JPEG, PNG or WebP and no larger than 3 MB.":
    "La imagen debe ser JPEG, PNG o WebP de hasta 3 MB.",
  "The image could not be processed.": "No se pudo procesar la imagen.",
  "Upload rejected. Your file has not been saved. Retry with another image.":
    "Carga rechazada. Tu archivo no se ha guardado. Reintenta con otra imagen.",
  "Line discounts": "Descuentos por partida",
  "Example tax — verify before use":
    "Impuesto de ejemplo: verificar antes de uso",
  "Time shown in your device time zone.":
    "La hora se muestra en la zona de tu dispositivo.",
  "Delete line": "Eliminar partida",
  Today: "Hoy",
  Opportunities: "Oportunidades",
  Customers: "Clientes",
  Quotes: "Presupuestos",
  "Service catalogue": "Catálogo de servicios",
  Settings: "Configuración",
  "New quote": "Nuevo presupuesto",
  "New opportunity": "Nueva oportunidad",
  "New customer": "Nuevo cliente",
  "View all": "Ver todo",
  Search: "Buscar",
  "Search opportunities": "Buscar oportunidades",
  "All statuses": "Todos los estados",
  "All services": "Todos los servicios",
  Painting: "Pintura",
  "Commercial cleaning": "Limpieza comercial",
  Maintenance: "Mantenimiento",
  New: "Nueva",
  Qualified: "Calificada",
  "Site visit": "Visita",
  Quoted: "Con presupuesto",
  Won: "Ganada",
  Lost: "Perdida",
  Draft: "Borrador",
  Sent: "Enviada",
  Approved: "Aprobada",
  Rejected: "Rechazada",
  Expired: "Vencida",
  Superseded: "Reemplazada",
  "Pending review": "Pendiente de revisión",
  Pending: "Pendiente",
  Completed: "Completado",
  Overdue: "Vencido",
  Unassigned: "Sin responsable",
  Customer: "Cliente",
  Service: "Servicio",
  Value: "Valor",
  Status: "Estado",
  Owner: "Responsable",
  Updated: "Actualizada",
  Opportunity: "Oportunidad",
  Contact: "Contacto",
  Email: "Correo electrónico",
  Phone: "Teléfono",
  Location: "Ubicación",
  Description: "Descripción",
  Source: "Origen",
  "Desired date": "Fecha deseada",
  Assignee: "Responsable",
  Save: "Guardar",
  "Saving…": "Guardando…",
  Cancel: "Cancelar",
  Close: "Cerrar",
  Back: "Volver",
  Continue: "Continuar",
  Create: "Crear",
  Add: "Añadir",
  Edit: "Editar",
  Delete: "Eliminar",
  Actions: "Acciones",
  Details: "Detalles",
  Activity: "Actividad",
  "Internal note": "Nota interna",
  "Customer message": "Mensaje para el cliente",
  "Add note": "Añadir nota",
  "Schedule visit": "Programar visita",
  "Follow-ups": "Seguimientos",
  "Add follow-up": "Añadir seguimiento",
  "Mark complete": "Marcar completado",
  "Due date": "Vencimiento",
  Notes: "Notas",
  Title: "Título",
  Name: "Nombre",
  "Company name": "Nombre de empresa",
  "Approximate location": "Ubicación aproximada",
  "Customer name": "Nombre del cliente",
  "Contact name": "Nombre de contacto",
  "Select customer": "Seleccionar cliente",
  "Select opportunity": "Seleccionar oportunidad",
  "Create quote": "Crear presupuesto",
  "Quote editor": "Editor de presupuesto",
  Preview: "Vista previa",
  "Line items": "Partidas",
  "Add line": "Añadir partida",
  "From catalogue": "Del catálogo",
  "Item description": "Descripción de partida",
  Quantity: "Cantidad",
  Unit: "Unidad",
  "Unit price (CAD)": "Precio unitario (CAD)",
  Amount: "Importe",
  Subtotal: "Subtotal",
  "Global discount": "Descuento global",
  Discount: "Descuento",
  "Net amount": "Importe neto",
  Tax: "Impuesto",
  Total: "Total",
  None: "Ninguno",
  Percentage: "Porcentaje",
  "Fixed amount": "Importe fijo",
  "Scope of work": "Alcance del trabajo",
  Exclusions: "Exclusiones",
  "Commercial terms": "Condiciones comerciales",
  "Valid until": "Válido hasta",
  "Save draft": "Guardar borrador",
  "Send proposal": "Enviar propuesta",
  "Record manual delivery": "Registrar entrega manual",
  "Simulate delivery": "Simular envío",
  "Simulated delivery": "Envío simulado",
  Delivery: "Entrega",
  "Version history": "Historial de versiones",
  "Download PDF": "Descargar PDF",
  "Open customer portal": "Abrir portal del cliente",
  "Approve discount": "Aprobar descuento",
  "Convert to job": "Convertir en trabajo",
  "Record deposit": "Registrar anticipo",
  "Deposit requested": "Anticipo solicitado",
  "Deposit received": "Anticipo recibido",
  "Manual payment record": "Registro manual de pago",
  "Payment reference": "Referencia del pago",
  Requested: "Solicitado",
  Received: "Recibido",
  "Partially recorded": "Registrado parcialmente",
  Recorded: "Registrado",
  "No payment integration is configured. Record only money received outside QuoteFlow.":
    "No hay integración de pagos configurada. Registra únicamente dinero recibido fuera de QuoteFlow.",
  "Review proposal": "Revisar propuesta",
  "Approve proposal": "Aprobar propuesta",
  "Reject proposal": "Rechazar propuesta",
  "Request changes": "Solicitar cambios",
  Comment: "Comentario",
  "I approve this version and its scope, exclusions, total and commercial terms.":
    "Apruebo esta versión y su alcance, exclusiones, total y condiciones comerciales.",
  "Commercial approval is recorded with your authenticated identity, version and timestamp.":
    "La aprobación comercial registra tu identidad autenticada, versión y fecha.",
  "Changes to a sent proposal create a new version. Previous versions remain in the history.":
    "Los cambios de una propuesta enviada crean una nueva versión. Las anteriores se conservan en el historial.",
  "Example tax — verify before real use":
    "Impuesto de ejemplo: verificar antes de uso real",
  "Prices and taxes are fictional examples, not tax advice.":
    "Los precios e impuestos son ejemplos ficticios, no asesoría fiscal.",
  "No results": "Sin resultados",
  "Try another filter or create your first record.":
    "Prueba otro filtro o crea el primer registro.",
  "Loading…": "Cargando…",
  "Try again": "Reintentar",
  Previous: "Anterior",
  Next: "Siguiente",
  Page: "Página",
  of: "de",
  "Saved successfully.": "Guardado correctamente.",
  "You are offline. Reconnect before saving or confirming an action.":
    "Sin conexión. Reconecta antes de guardar o confirmar una acción.",
  "Demo — fictional data": "Demo — datos ficticios",
  "Read-only sample": "Muestra de solo lectura",
  "Sample screens use fictional data. Changes are unavailable here. Start an authenticated demo to save work.":
    "Estas pantallas muestran datos ficticios. Los cambios no están disponibles. Inicia una demo autenticada para guardar.",
  "Start demo": "Iniciar demo",
  "Reset my demo": "Reiniciar mi demo",
  "Sign out": "Cerrar sesión",
  "Sign in": "Iniciar sesión",
  "Try demo": "Probar demo",
  Language: "Idioma",
  Theme: "Tema",
  Light: "Claro",
  Dark: "Oscuro",
  "Open navigation": "Abrir navegación",
  "Close navigation": "Cerrar navegación",
  Workspace: "Espacio de trabajo",
  "Fictional workspace": "Espacio ficticio",
  Security: "Seguridad",
  Privacy: "Privacidad",
  "Case study": "Caso de estudio",
  "Install app": "Instalar aplicación",
  "A calmer way to win the next job.":
    "Una forma más clara de ganar el próximo trabajo.",
  "Good morning. Let’s move things forward.":
    "Buenos días. Hagamos avanzar el trabajo.",
  "Here’s what needs your attention today.": "Esto necesita tu atención hoy.",
  "Needs your attention": "Necesita tu atención",
  "Quotes awaiting a decision": "Presupuestos pendientes de decisión",
  "Overdue follow-ups": "Seguimientos vencidos",
  "Opportunities without an owner": "Oportunidades sin responsable",
  "Pipeline value": "Valor de oportunidades",
  "Open opportunities": "Oportunidades abiertas",
  "Approval rate": "Tasa de aprobación",
  "Approved value": "Valor aprobado",
  "Your next steps": "Tus próximos pasos",
  "Recent opportunities": "Oportunidades recientes",
  "Keep the conversation moving": "Mantén la conversación activa",
  "Your pipeline, in focus.": "Tus oportunidades, en perspectiva.",
  "Every request has a next step.": "Cada solicitud tiene un siguiente paso.",
  "People behind the next project.":
    "Las personas detrás del próximo proyecto.",
  "A consistent starting point.": "Un punto de partida consistente.",
  "Services, materials and example prices for your proposals.":
    "Servicios, materiales y precios de ejemplo para tus propuestas.",
  "Business details": "Datos del negocio",
  Organization: "Organización",
  "Time zone": "Zona horaria",
  Currency: "Moneda",
  "Discount approval limit (%)": "Límite de descuento sin revisión (%)",
  "Tax name": "Nombre del impuesto",
  "Tax rate (%)": "Tasa del impuesto (%)",
  "Coverage area": "Área de cobertura",
  "Public request page": "Página pública de solicitudes",
  "Team members": "Integrantes",
  "Invite member": "Invitar integrante",
  Role: "Rol",
  Coordinator: "Coordinador",
  Estimator: "Cotizador",
  Client: "Cliente",
  "Revoke access": "Revocar acceso",
  Authentication: "Autenticación",
  "Manage two-step verification": "Gestionar verificación en dos pasos",
  Messaging: "Mensajería",
  "External email delivery is not configured. Prepared messages stay in the test outbox.":
    "El envío externo de correo no está configurado. Los mensajes preparados quedan en la bandeja de prueba.",
  "Test outbox": "Bandeja de prueba",
  "Prepare email": "Preparar correo",
  Subject: "Asunto",
  Message: "Mensaje",
  "No external message was sent.": "No se ha enviado ningún mensaje externo.",
  "Prepare draft": "Preparar borrador",
  Password: "Contraseña",
  "Forgot password?": "¿Olvidaste la contraseña?",
  "Welcome back.": "Te damos la bienvenida.",
  "Sign in to your workspace to keep the next job moving.":
    "Accede a tu espacio para hacer avanzar el próximo trabajo.",
  "Reset your password": "Restablecer contraseña",
  "Send recovery link": "Enviar enlace de recuperación",
  "New password": "Nueva contraseña",
  "Update password": "Actualizar contraseña",
  "Two-step verification": "Verificación en dos pasos",
  "Enrol authenticator": "Configurar autenticador",
  "Authenticator code": "Código del autenticador",
  "Verify code": "Verificar código",
  "Remove authenticator": "Retirar autenticador",
  "Factor ID": "ID del factor",
  "Keep your authenticator recovery process secure. Contact the organization owner if you lose access.":
    "Protege el proceso de recuperación de tu autenticador. Contacta al dueño de la organización si pierdes acceso.",
  "Accept invitation": "Aceptar invitación",
  "Invitation token": "Token de invitación",
  "Sign in with the invited email before accepting. Invitations expire and can be used once.":
    "Accede con el correo invitado antes de aceptar. Las invitaciones caducan y son de un solo uso.",
  "Request a quote": "Solicitar presupuesto",
  "Tell us about your project.": "Cuéntanos sobre tu proyecto.",
  "A few details today. A clear proposal next.":
    "Unos detalles hoy. Una propuesta clara después.",
  "Your request was received.": "Tu solicitud fue recibida.",
  "Receipt reference": "Referencia de recepción",
  "This confirms receipt only. No external email has been sent and portal access has not been granted.":
    "Solo se confirma la recepción. No se ha enviado correo externo ni concedido acceso al portal.",
  "Photos can be shared later through an authenticated account.":
    "Las fotos se pueden compartir después mediante una cuenta autenticada.",
  "Please use fictional information in this demonstration.":
    "Usa información ficticia en esta demostración.",
  "Connection required": "Se requiere conexión",
  "Backend configuration required": "Se requiere configurar el backend",
  "Supabase is not configured for this environment. No data has been saved. You can explore read-only sample screens or configure the backend using README.md.":
    "Supabase no está configurado en este entorno. No se han guardado datos. Puedes explorar pantallas de muestra o configurar el backend siguiendo README.md.",
  "Explore sample screens": "Explorar pantallas de muestra",
  "Your session is required": "Se requiere tu sesión",
  "Sign in or start an isolated demo to access this workspace.":
    "Inicia sesión o una demo aislada para acceder a este espacio.",
  "Your demo workspace lasts two hours and contains only fictional data.":
    "Tu espacio de demostración dura dos horas y contiene solo datos ficticios.",
  "A real workflow. A safe place to try it.":
    "Un flujo real. Un lugar seguro para probarlo.",
  "Create an isolated workspace, prepare a proposal and follow it through approval. External email and payments are disabled.":
    "Crea un espacio aislado, prepara una propuesta y sigue su aprobación. Los correos externos y los pagos están deshabilitados.",
  "Starting…": "Iniciando…",
  "Back to QuoteFlow": "Volver a QuoteFlow",
  Request: "Solicitud",
  Proposal: "Propuesta",
  Approval: "Aprobación",
  Job: "Trabajo",
  "From the first request to the next job.":
    "De la primera solicitud al próximo trabajo.",
  "One considered workflow for painting, commercial cleaning and maintenance businesses.":
    "Un flujo pensado para negocios de pintura, limpieza comercial y mantenimiento.",
  "Capture the request.": "Recibe la solicitud.",
  "Build a clear proposal.": "Prepara una propuesta clara.",
  "Keep the follow-up human.": "Da seguimiento personal.",
  "Give every enquiry an owner, a scope and a next step.":
    "Asigna responsable, alcance y siguiente paso a cada consulta.",
  "Exact totals, version history and a proposal your customer can understand.":
    "Totales exactos, historial de versiones y una propuesta que tu cliente pueda entender.",
  "Know what needs attention, record approval and move work forward.":
    "Identifica lo pendiente, registra la aprobación y haz avanzar el trabajo.",
  "Built for the business between 3 and 15 people.":
    "Para el negocio de entre 3 y 15 personas.",
  "Less chasing. More clarity.": "Menos pendientes. Más claridad.",
  "A portfolio demonstration with fictional organizations and customers.":
    "Demostración de portafolio con organizaciones y clientes ficticios.",
  "View case study": "Ver caso de estudio",
  "Contact details are not configured.":
    "Los datos de contacto no están configurados.",
  "Practical controls. Clear boundaries.":
    "Controles prácticos. Límites claros.",
  "Permissions are checked on the server and in database row policies. Customer access requires an authenticated account and explicit membership.":
    "Los permisos se comprueban en servidor y en políticas de filas de la base. El acceso de clientes requiere cuenta autenticada y membresía explícita.",
  "Private attachments are delivered through a permission-checked server endpoint. Public uploads and user PDFs are unavailable without a quarantine service.":
    "Los adjuntos privados se entregan mediante un endpoint que comprueba permisos. Las cargas públicas y los PDF de usuarios requieren un servicio de cuarentena.",
  "Business changes retain an audit history. This implementation does not claim certification or universal legal validity for approvals.":
    "Los cambios del negocio conservan historial. Esta implementación no afirma certificación ni validez jurídica universal de las aprobaciones.",
  "Privacy, with the context included.": "Privacidad con contexto.",
  "Demo workspaces contain fictional data, expire after two hours and can be reset by their visitor. Do not enter personal or real customer information.":
    "Los espacios demo contienen datos ficticios, caducan tras dos horas y su visitante puede reiniciarlos. No ingreses información personal ni de clientes reales.",
  "In service mode, the organization controls its business records. Responsible organization, privacy contact, retention periods and provider locations must be configured before real use.":
    "En modo de servicio, la organización controla sus registros. Antes de uso real deben configurarse responsable, contacto de privacidad, conservación y ubicaciones de proveedores.",
  "No third-party analytics are added to private content. Downloads you save outside the app cannot be recalled by QuoteFlow.":
    "No se añade analítica de terceros al contenido privado. Los archivos descargados fuera de la aplicación no pueden retirarse.",
  "From scattered requests to a considered workflow.":
    "De solicitudes dispersas a un flujo claro.",
  Before: "Antes",
  After: "Después",
  "Requests in email, prices in spreadsheets, follow-ups in memory.":
    "Solicitudes en correo, precios en hojas de cálculo, seguimientos de memoria.",
  "A shared pipeline, exact versioned proposals and recorded commercial approvals.":
    "Oportunidades compartidas, propuestas exactas versionadas y aprobaciones registradas.",
  "Next.js, TypeScript, Supabase Postgres/Auth/Storage, and a server-side BFF. No AI pricing or invented customer results.":
    "Next.js, TypeScript, Supabase Postgres/Auth/Storage y BFF en servidor. Sin precios con IA ni resultados de clientes inventados.",
  Offline: "Sin conexión",
  "QuoteFlow needs a connection to load business records and confirm changes. Your private data is not stored in the offline cache.":
    "QuoteFlow necesita conexión para cargar registros y confirmar cambios. Los datos privados no se guardan en la caché sin conexión.",
  "Return to workspace": "Volver al espacio",
  "You have unsaved changes. Leave this page?":
    "Tienes cambios sin guardar. ¿Salir de esta página?",
  "This sample is read-only. Start an authenticated demo to make changes.":
    "Esta muestra es de solo lectura. Inicia una demo autenticada para hacer cambios.",
  "Please check the highlighted fields.": "Revisa los campos indicados.",
  "The request could not be completed. Your draft has been kept.":
    "No se pudo completar la solicitud. Tu borrador se ha conservado.",
  "A newer version exists. Reload the record before retrying. Your draft has been kept.":
    "Existe una versión más reciente. Recarga el registro antes de reintentar. Tu borrador se ha conservado.",
  "Session expired. Sign in again before saving. Your draft has been kept.":
    "La sesión caducó. Inicia sesión antes de guardar. Tu borrador se ha conservado.",
  "You do not have permission to perform this action.":
    "No tienes permiso para realizar esta acción.",
  "Confirm reset": "Confirmar reinicio",
  "This removes only your fictional demo records and starts again. Continue?":
    "Esto elimina solo tus registros demo ficticios y vuelve a empezar. ¿Continuar?",
  "Confirm access removal": "Confirmar retirada de acceso",
  "This member will lose access to the organization.":
    "Este integrante perderá el acceso a la organización.",
  "Loss reason": "Motivo de pérdida",
  Archive: "Archivar",
  Attachments: "Adjuntos",
  "No attachments": "Sin adjuntos",
  "Upload image": "Subir imagen",
  "One JPEG, PNG or WebP image up to 3 MB. Public demo uploads are disabled.":
    "Una imagen JPEG, PNG o WebP de hasta 3 MB. Las cargas están deshabilitadas en la demo pública.",
  Visibility: "Visibilidad",
  Internal: "Interna",
  "Shared with customer": "Compartida con cliente",
  Quote: "Presupuesto",
  Version: "Versión",
  "No follow-ups due. A clear desk, for now.":
    "Sin seguimientos pendientes. Todo al día, por ahora.",
  "View opportunity": "Ver oportunidad",
  "No records yet": "Aún no hay registros",
  "Service item": "Servicio",
  "Price (CAD)": "Precio (CAD)",
  "Visit date": "Fecha de visita",
  "Record saved.": "Registro guardado.",
  "Approval recorded.": "Aprobación registrada.",
  "Send mode": "Modo de envío",
  "Manual delivery": "Entrega manual",
  "A manual delivery record confirms that you shared this proposal outside the app. It does not send email.":
    "Una entrega manual confirma que compartiste la propuesta fuera de la aplicación. No envía correo.",
  Account: "Cuenta",
  "Retention days": "Días de conservación",
  "Open request form": "Abrir formulario de solicitud",
  "Invitation created. Share the token securely with the intended recipient. No email was sent.":
    "Invitación creada. Comparte el token de forma segura con el destinatario. No se ha enviado correo.",
  "Data updated": "Datos actualizados",
  Refresh: "Actualizar",
  "Fictional example": "Ejemplo ficticio",
  Estimate: "Estimación",
  "Total open value": "Valor abierto total",
  Overview: "Resumen",
  "About this proposal": "Sobre esta propuesta",
  "Prepared for": "Preparado para",
  "Prepared by": "Preparado por",
  "This proposal is no longer available for a decision.":
    "Esta propuesta ya no admite una decisión.",
  "Tax snapshot": "Impuestos de la versión",
  "Delivery recorded.": "Entrega registrada.",
  "Read-only": "Solo lectura",
  "Pending owner review": "Pendiente de revisión del dueño",
  "View proposal": "Ver propuesta",
  "For your next chapter of work.": "Para la próxima etapa de tu negocio.",
  "Clear proposals. Better follow-through.":
    "Propuestas claras. Mejor seguimiento.",
  "Proposal management for Canadian service businesses.":
    "Gestión de propuestas para negocios de servicios de Canadá.",
  "Nothing gets lost between the request and the yes.":
    "Nada se pierde entre la solicitud y el sí.",
  "Focus on today": "Concéntrate en hoy",
  "Track every opportunity": "Sigue cada oportunidad",
  "Make it easy to say yes": "Facilita decir que sí",
  "Prepare an email draft": "Preparar un borrador de correo",
  "Review and copy this draft. External delivery is not configured.":
    "Revisa y copia este borrador. El envío externo no está configurado.",
  "Copy draft": "Copiar borrador",
  Copied: "Copiado",
  "Review required": "Revisión requerida",
  "Send simulated proposal": "Simular envío de propuesta",
  Confirmation: "Confirmación",
  "Customer access": "Acceso del cliente",
  Invitation: "Invitación",
  "Switch workspace": "Cambiar espacio",
  "Existing workspaces": "Espacios disponibles",
  "No personal data": "Sin datos personales",
  "Two-hour workspace": "Espacio de dos horas",
  "No external sends": "Sin envíos externos",
};

type UiContextValue = {
  locale: "en-CA" | "es";
  setLocale: (locale: "en-CA" | "es") => void;
  theme: "light" | "dark";
  setTheme: (theme: "light" | "dark") => void;
  t: (text: string) => string;
  online: boolean;
  broadcastSessionEvent: (event: "demo_actor_changed") => void;
};
const UiContext = createContext<UiContextValue | null>(null);

const preferenceEvent = "quoteflow-preference-change";
function subscribePreferences(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(preferenceEvent, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(preferenceEvent, callback);
  };
}
function subscribeNetwork(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}
function subscribeDeviceTimeZone(callback: () => void) {
  window.addEventListener("focus", callback);
  return () => window.removeEventListener("focus", callback);
}
export function useDeviceTimeZone(): string | null {
  return useSyncExternalStore(
    subscribeDeviceTimeZone,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    () => null,
  );
}
export function UiProvider({ children }: { children: ReactNode }) {
  const sessionChannel = useRef<BroadcastChannel | null>(null);
  const locale = useSyncExternalStore(
    subscribePreferences,
    () =>
      localStorage.getItem("qf-locale") === "es"
        ? ("es" as const)
        : ("en-CA" as const),
    () => "en-CA" as const,
  );
  const theme = useSyncExternalStore(
    subscribePreferences,
    () =>
      localStorage.getItem("qf-theme") === "dark"
        ? ("dark" as const)
        : ("light" as const),
    () => "light" as const,
  );
  const online = useSyncExternalStore(
    subscribeNetwork,
    () => navigator.onLine,
    () => true,
  );
  useEffect(() => {
    if ("serviceWorker" in navigator)
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    const onPageShow = (event: PageTransitionEvent) => {
      if (
        event.persisted &&
        ["/app", "/portal"].some((path) => location.pathname.startsWith(path))
      )
        location.reload();
    };
    const onVisible = () => {
      if (
        document.visibilityState !== "visible" ||
        !["/app", "/portal"].some((path) =>
          location.pathname.startsWith(path),
        ) ||
        new URLSearchParams(location.search).get("preview") === "1"
      )
        return;
      void fetch("/api/session", {
        credentials: "same-origin",
        cache: "no-store",
      })
        .then(async (response) => {
          if (response.status === 401 || response.status === 403) {
            location.replace("/login");
            return;
          }
          if (response.ok) {
            const value = (await response.json()) as {
              configured?: boolean;
              user?: unknown;
            };
            if (value.configured && !value.user) location.replace("/login");
          }
        })
        .catch(() => undefined);
    };
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisible);
    const logoutChannel =
      typeof BroadcastChannel === "function"
        ? new BroadcastChannel("qf-session")
        : null;
    sessionChannel.current = logoutChannel;
    if (logoutChannel)
      logoutChannel.onmessage = (event) => {
        if (!/^\/(?:app|portal)(?:\/|$)/.test(location.pathname)) return;
        if (event.data === "logout" || event.data === "demo_actor_changed") {
          window.dispatchEvent(new Event("qf-identity-changed"));
          document.documentElement.dataset.sessionReloading = "true";
          if (event.data === "logout") location.replace("/login");
          else location.reload();
        }
      };
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisible);
      logoutChannel?.close();
      sessionChannel.current = null;
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = locale === "es" ? "es" : "en-CA";
  }, [theme, locale]);
  const setLocale = (value: "en-CA" | "es") => {
    localStorage.setItem("qf-locale", value);
    document.cookie =
      "qf-locale=" + value + "; Path=/; SameSite=Lax; Max-Age=31536000";
    window.dispatchEvent(new Event(preferenceEvent));
  };
  const setTheme = (value: "light" | "dark") => {
    localStorage.setItem("qf-theme", value);
    window.dispatchEvent(new Event(preferenceEvent));
  };
  const t = useCallback(
    (text: string) => (locale === "es" ? (spanish[text] ?? text) : text),
    [locale],
  );
  const broadcastSessionEvent = (event: "demo_actor_changed") => {
    sessionChannel.current?.postMessage(event);
  };
  return (
    <UiContext.Provider
      value={{
        locale,
        setLocale,
        theme,
        setTheme,
        t,
        online,
        broadcastSessionEvent,
      }}
    >
      {children}
    </UiContext.Provider>
  );
}

export function useUi() {
  const value = useContext(UiContext);
  if (!value) throw new Error("UiProvider is required");
  return value;
}

export function useUnsavedChanges(dirty: boolean) {
  useEffect(() => {
    let identityChanged = false;
    const onIdentityChanged = () => {
      identityChanged = true;
    };
    const handler = (event: BeforeUnloadEvent) => {
      if (dirty && !identityChanged) event.preventDefault();
    };
    const onLink = (event: MouseEvent) => {
      const target =
        event.target instanceof Element ? event.target.closest("a") : null;
      if (
        !dirty ||
        identityChanged ||
        !target ||
        target.target === "_blank" ||
        target.hasAttribute("download") ||
        target.href === location.href ||
        target.getAttribute("href")?.startsWith("#")
      )
        return;
      const message =
        document.documentElement.lang === "es"
          ? "Tienes cambios sin guardar. ¿Salir de esta página?"
          : "You have unsaved changes. Leave this page?";
      if (!window.confirm(message)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener("beforeunload", handler);
    window.addEventListener("qf-identity-changed", onIdentityChanged);
    document.addEventListener("click", onLink, true);
    return () => {
      window.removeEventListener("beforeunload", handler);
      window.removeEventListener("qf-identity-changed", onIdentityChanged);
      document.removeEventListener("click", onLink, true);
    };
  }, [dirty]);
}
