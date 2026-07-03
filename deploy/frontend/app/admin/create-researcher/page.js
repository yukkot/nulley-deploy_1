import CreateResearcherForm from '@/components/create-researcher-form';

export const metadata = {
  title: 'Crear Investigador | Admin',
};

// solo se crea pagina, y de aqui se llama al formulario
export default function CreateResearcherPage() {
  return (
    <section className="page-stack">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Admin</p>
            <h1>New Researcher</h1>
            <p>Use the form to add new researchers</p>
          </div>
        </div>

        <CreateResearcherForm />
      </section>
    </section>
  );
}
