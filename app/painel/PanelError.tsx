export function PanelError() {
  return (
    <div
      role="alert"
      className="mt-10 rounded-[2rem] border border-red-200 bg-red-50 px-8 py-12 text-center"
    >
      <p className="font-[var(--font-heading)] text-3xl text-[#1f1f1f]">
        Não foi possível carregar os dados da planilha.
      </p>
      <p className="mx-auto mt-3 max-w-md leading-7 text-[#666]">
        Atualize a página em alguns instantes. Se o problema continuar,
        confira a implantação do Apps Script e as variáveis de ambiente.
      </p>
    </div>
  );
}
