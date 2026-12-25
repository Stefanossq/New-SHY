/** Do projeto aos arquivos. Fica fora de generate.ts porque traz todos os templates junto: só a tela final carrega. */
import { APPS } from '../../shared/catalog';
import { compose, slugify, type FileMap } from '../../shared/compose';
import { GENERATOR_VERSION, imageOf, type Project } from './generate';
import { TEMPLATE_SOURCE } from './templates';

export const projectSlug = (project: Project) => slugify(project.studio.brand.name, APPS[project.input.app].defaultSlug);

export const projectFiles = (project: Project): FileMap => {
  const { studio, input } = project;
  return compose(
    {
      app: input.app,
      features: input.features,
      slug: projectSlug(project),
      brand: studio.brand,
      products: studio.catalog?.products,
      productFields: studio.catalog?.fields,
      productImages: studio.catalog?.products.map((p) => imageOf(project, p)),
      contentSource: project.contentSource,
      generatorVersion: GENERATOR_VERSION,
    },
    TEMPLATE_SOURCE,
  );
};
