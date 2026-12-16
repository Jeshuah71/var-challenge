// Import the soccer field visualization.
import SoccerField from './components/SoccerField'

function App() {
  return (
    <main>

      {/* Display the game title and introduction. */}
      <h1>VAR Challenge</h1>

      <p>Think you can beat the referee?</p>

      {/* Render the interactive soccer field. */}
      <SoccerField />

    </main>
  )
}

export default App
