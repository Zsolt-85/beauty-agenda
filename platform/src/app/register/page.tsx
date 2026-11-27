import ProviderForm from "@/components/provider-form";

export default function RegisterPage() {
  return (
    <main>
      <h1>Become a provider</h1>
      <p>
        Submit your business details for review. Your profile stays private
        until an admin approves it.
      </p>
      <ProviderForm />
    </main>
  );
}
