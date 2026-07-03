import GlobalYearlyChart from '@/components/global-yearly-chart';
import YearlyPerResearcherChart from '@/components/yearly-per-researcher-chart';

export const metadata = {
  title: 'Statistics | Nulley'
};

export const dynamic = 'force-dynamic'; 

//presentamos toda la seccion de estadisticas
//en la que se delega la carga de los elementos a sus hijos
export default function EstadisticasPage() {
  return (
    <section className="page-stack">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <h2>Statistics</h2>
          </div>
        </div>

        <div className="cards-grid cards-grid--narrow">
          <article className="panel-card panel-card--wide chart-card">
            <h3>Global yearly publications</h3>
            <GlobalYearlyChart />
          </article>

          <article className="panel-card panel-card--wide chart-card">
            <h3>Publications per researcher (yearly)</h3>
            <YearlyPerResearcherChart />
          </article>
        </div>
      </section>
    </section>
  );
}