# Perfil de Discord (opcional)

GitHub Pages sirve la portada estática. El perfil funciona sin backend gracias al avatar local incrustado. Para sincronizarlo con Discord, ejecuta este servicio en Oracle con Node.js 22 o superior.

1. Crea una aplicación/bot dedicado en el portal de desarrolladores de Discord. No necesita permisos administrativos, acceso a mensajes ni intents privilegiados para esta consulta.
2. Obtén tu propio ID de Discord mediante el modo desarrollador. Guarda las variables en un archivo privado **fuera del repositorio**, con permisos de lectura exclusivos de tu usuario:
   ```dotenv
   DISCORD_USER_ID=TU_ID
   DISCORD_BOT_TOKEN=TOKEN_DEL_BOT
   PORT=8787
   ```
3. En el servidor, arranca desde el directorio del repositorio:
   ```sh
   pm2 start backend/profile.mjs --name gaspy-profile --node-args="--env-file=/ruta/privada/gaspy-profile.env"
   curl -fsS http://127.0.0.1:8787/profile
   ```
4. Usa tu proxy inverso HTTPS existente para dirigir únicamente `/profile` al puerto local 8787. No publiques ese puerto directamente. Comprueba que el dominio y el certificado sean válidos.
5. En `index.html`, rellena el atributo `content` de la etiqueta meta `discord-profile-endpoint` con la URL HTTPS pública terminada en `/profile`. Publica ese cambio en GitHub Pages.

El endpoint publica solo nombre de usuario, nombre visible y URL de avatar de una cuenta fija. Es público: CORS no es autenticación. No incluyas datos que no quieras publicar. No se registra actividad, servidores, mensajes ni presencia. La caché del servidor dura diez segundos, con pausa de reintento y respaldo temporal si falla Discord. La página consulta al abrirse, cada diez segundos mientras está visible y al volver a la pestaña. Los avatares animados conservan el formato GIF. El cambio suele aparecer en segundos, pero no es instantáneo garantizado (depende de Discord y de la red). Si el endpoint no responde, la web mantiene su perfil estático.

Nunca uses un token de usuario de Discord ni pegues un token de bot en HTML, commits, capturas o chats. Si ya se expuso uno, revócalo y genera otro.

El servicio no requiere OAuth de visitantes: la cuenta se vincula una vez configurando su ID de Discord en Oracle. No se ha desplegado en Oracle ni probado con credenciales reales.
