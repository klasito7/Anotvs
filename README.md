# Anotvs

Un solo lugar para anotar todo. Hablás o escribís, la app separa la frase en cosas sueltas y cada una va a donde corresponde:

| Decís | Es | Va a |
|---|---|---|
| "Paseé a Vaca 40 minutos" | Paseo | Lifebgood |
| "Falta yerba y papel higiénico" | Compras | Myndvs, nota **Compras** |
| "Gasté 12 lucas en el súper" | Gasto | Myndvs, nota **Gastos del mes** |
| "Acordate de pagar la luz el viernes" | Tarea | Myndvs |
| "Mañana a las 16 dentista" | Evento | Myndvs |
| Cualquier otra cosa | Nota | Myndvs |

Antes de guardar te muestra un papelito por cosa. Con **Cambiar** corregís el tipo, el monto, el día o lo que sea.

## Cómo funciona
- Sin IA ni servidores: son reglas (`js/parse.js`; las fechas, en `js/fecha.js`, igual al de Myndvs). Entiende lucas, gambas, palos, "luca y media", "ayer a la tarde", "una hora y cuarto".
- Comparte navegador con Lifebgood y Myndvs (mismo sitio, `klasito7.github.io`). Deja cada cosa en `localStorage`: `anotvs-q:lb:<id>` o `anotvs-q:my:<id>`. En el momento abre la otra app escondida (un iframe con `#motor`), que la guarda con sus propias reglas y la borra de ahí. Si algo falla, queda anotada y se reintenta sola, o entra al abrir la otra app.
- Eventos y tareas van también a Google con la conexión de Myndvs. El permiso de Google dura una hora: cuando vence, al guardar un evento se abre un instante la ventanita de Google.
- Tiene que ser el mismo navegador donde usás Lifebgood y Myndvs.
- El dictado es el de Chrome, que normalmente procesa la voz en servidores de Google. La app no graba ni guarda audio.
- Si Myndvs tiene contraseña, lo anotado queda sin cifrar en este navegador hasta que abrís Myndvs; después se borra de acá.

## Al tocar el código
- `node test/frases.js` tiene que dar todo bien. Frase que entienda mal: se agrega ahí primero.
- Subir la versión `V` de `sw.js` con cada cambio.
- Nunca azul con amarillo.
