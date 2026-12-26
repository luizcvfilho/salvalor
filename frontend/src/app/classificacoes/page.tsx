import { SectionNavigation } from "../../components/details/section-navigation";
import { connection } from "next/server";
import { PageHeading } from "../../components/details/report-layout";
import { CategoriesCatalog } from "../../ui/pages/categories-catalog";
import { TagsCatalog } from "../../ui/pages/tags-catalog";

export default async function Page({ searchParams }: PageProps<"/classificacoes">) {
  await connection();
  const tags = (await searchParams).aba === "etiquetas";
  return <main className="salvalor-shell report-layout">
    <PageHeading title="Classificações" />
    <SectionNavigation section="classificacoes" label="Catálogos de classificação" />
    {tags ? <TagsCatalog /> : <CategoriesCatalog />}
  </main>;
}
