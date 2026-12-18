# Políticas y procedimientos de seguridad de Dev Readme Stats <!-- omit in toc -->

Este documento describe los procedimientos de seguridad y las políticas generales del proyecto Dev Readme Stats.

- [Reporte de vulnerabilidades](#reporte-de-vulnerabilidades)
- [Política de divulgación](#política-de-divulgación)

## Reporte de vulnerabilidades

El equipo de Dev Readme Stats y la comunidad tomamos todas las vulnerabilidades de seguridad muy en serio. Gracias por mejorar la seguridad de nuestro software de código abierto. Agradecemos los informes responsables y haremos todo lo posible por reconocer tu contribución.

Notifica vulnerabilidades de seguridad enviando un correo al equipo de Dev Readme Stats:

```
ja82783643@gmail.com
```

El administrador principal confirmará la recepción en un plazo de 24 horas y enviará una respuesta más detallada en un máximo de 48 horas. Tras la primera respuesta, el equipo de seguridad proporcionará actualizaciones sobre el parche y la comunicación oficial, y puede solicitar información adicional para mejorar el tratamiento del caso.

Para reportar vulnerabilidades en módulos externos, contacta con quien mantenga ese módulo (persona o equipo responsable).

## Política de divulgación

Cuando el equipo de seguridad recibe un reporte de vulnerabilidad, asigna un responsable que coordina la corrección y el lanzamiento del parche mediante las siguientes acciones:

- Confirmar el problema detectado.
- Revisar el código en busca de problemas similares.
- Preparar parches de corrección para publicarlos lo antes posible en el repositorio oficial y en los canales de distribución asociados.

## Información para el diagnóstico

Indica el repositorio afectado, el commit, la tarjeta y unos pasos reproducibles con datos ficticios. Omite tokens, cabeceras de autorización, archivos de entorno y datos privados. Si una credencial quedó expuesta, revócala y revisa su uso antes de reemplazarla.

La [Action](https://github.com/alvar3zjos3/dev-readme-stats-action) y el motor de este proyecto se actualizan por separado. Incluye ambas revisiones cuando el fallo esté relacionado con la publicación de tarjetas. La ruta de estado de Vercel ofrece disponibilidad agregada. Consulta la [guía de despliegue](readme.md#despliegue) para restringir el acceso y elegir los permisos.
