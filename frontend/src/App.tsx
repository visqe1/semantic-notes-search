import { useState } from 'react'
import Upload from './components/Upload'
import Search from './components/Search'
import './App.css'

function App() {
  const [tab, setTab] = useState<'search' | 'upload'>('search')
  const [refresh, setRefresh] = useState(0)

  return (
    <div className="app">
      <header>
        <h1>semantic notes</h1>
        <p>search pdfs + markdown with tf-idf or embeddings</p>
      </header>

      <nav className="tabs">
        <button className={tab === 'search' ? 'active' : ''} onClick={() => setTab('search')}>
          search
        </button>
        <button className={tab === 'upload' ? 'active' : ''} onClick={() => setTab('upload')}>
          upload
        </button>
      </nav>

      <main>
        {tab === 'search' ? (
          <Search key={refresh} />
        ) : (
          <Upload onUpload={() => setRefresh(r => r + 1)} />
        )}
      </main>

      <footer>
        <span>arrows to navigate</span>
        <span>enter to expand</span>
      </footer>
    </div>
  )
}

export default App
