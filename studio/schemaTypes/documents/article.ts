import {defineField, defineType} from 'sanity'
import modulesList from '../objects/modules/modulesList'
import {baseLanguage} from '../locale/supportedLanguages'
import {IoPersonOutline} from 'react-icons/io5'
import slug from '../fields/slug'
import rebondsAutoField from '../misc/rebondsAutoField'
import modulesListArticle from '../objects/modules/modulesListArticle'

export default defineType({
  type: 'document',
  name: 'article',
  title: 'Article',
  icon: IoPersonOutline,
  groups: [
    {
      default: true,
      name: 'editorial',
      title: 'Editorial',
    },
    {
      name: 'seo',
      title: 'SEO',
    },
  ],
  fields: [
    defineField({
      name: 'seo',
      type: 'seo',
      group: 'seo',
    }),
    defineField({
      name: 'date',
      type: 'date',
      title: 'Date de publication',
      group: 'editorial',
    }),
    defineField({
      name: 'title',
      type: 'localeString',
      title: 'Titre',
      description: 'Le nom de la page',
      group: 'editorial',
    }),
    slug,
    defineField({
      name: 'subTitle',
      title: 'Sous titre',
      type: 'localeText',
      group: 'editorial',
    }),
    defineField({
      name: 'description',
      title: 'Description',
      description: "Description visible sour l'image en pied de carte",
      type: 'localeText',
      group: 'editorial',
    }),
    defineField({
      name: 'imageCover',
      type: 'image',
      title: 'Image de couverture',
      options: {hotspot: true},
      // fields: imageFields,

      group: 'editorial',
    }),

    defineField({
      name: 'tags',
      title: 'Tags',
      type: 'array',
      of: [{type: 'reference', to: [{type: 'tag'}]}],
      group: 'editorial',
    }),
    defineField({
      name: 'artists',
      title: 'Artiste(s) lié(s)',
      type: 'array',
      of: [{type: 'reference', to: [{type: 'artist'}]}],
      group: 'editorial',
    }),
    defineField({
      name: 'exhibitions',
      title: 'Exposition(s) liée(s)',
      type: 'array',
      of: [{type: 'reference', to: [{type: 'exhibition'}]}],
      group: 'editorial',
    }),
    defineField({
      name: 'prix',
      title: 'Prix et bourse lié(s)',
      type: 'array',
      of: [{type: 'reference', to: [{type: 'prix'}]}],
      group: 'editorial',
    }),

    defineField({
      name: 'modules',
      title: 'Modules',
      description: 'Zone de contenu Modulaire (images, textes, embed)',
      type: 'array',
      of: modulesListArticle,
      group: 'editorial',
    }),
    rebondsAutoField,
  ],

  preview: {
    select: {
      title: `title.${baseLanguage}`,
      slug: 'slug',
      image: 'imageCover',
    },
    prepare(selection) {
      const {title, slug, image} = selection
      // console.log(images)
      return {
        title: title,
        subtitle: `/article/${slug.current}`,
        media: image,
      }
    },
  },
})
