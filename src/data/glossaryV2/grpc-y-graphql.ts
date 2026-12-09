import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Resolver de GraphQL': {
      term: 'Resolver de GraphQL',
      simple:
        'Función del servidor GraphQL que sabe conseguir el valor de UN campo del esquema (por ejemplo, el producto de una reseña). El servidor arma la respuesta llamando al resolver de cada campo pedido.',
    },
    'Problema N+1': {
      term: 'Problema N+1',
      simple:
        'Hacer 1 consulta para traer una lista de N elementos y luego 1 consulta más por cada elemento: N+1 viajes a la base de datos cuando bastaban 2. Se corrige agrupando las claves en una sola consulta.',
    },
  },
  aliases: {
    'resolver de GraphQL': 'Resolver de GraphQL',
    'resolvers de GraphQL': 'Resolver de GraphQL',
    'Resolvers de GraphQL': 'Resolver de GraphQL',
    'problema N+1': 'Problema N+1',
  },
}

export default ext
