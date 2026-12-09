import { redirect } from "next/navigation";

// A seção de presentes vive na página inicial (#presentes).
// Esta rota existe só para que links antigos ou compartilhados
// de /presentes continuem funcionando.
export default function PresentesPage() {
  redirect("/#presentes");
}
