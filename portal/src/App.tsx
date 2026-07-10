import Chat from "./components/Chat";

export default function App() {
  return (
    <div className="min-h-full bg-paper text-ink flex flex-col">
      <header className="border-b border-black/10 px-6 py-4">
        <h1 className="text-lg font-semibold">诸葛测</h1>
      </header>
      <main className="flex-1 min-h-0">
        <Chat />
      </main>
    </div>
  );
}
