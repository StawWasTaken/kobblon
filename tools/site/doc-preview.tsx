/* One policy, on its own, to look at the document drawing. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { ToastProvider } from '@/components/ui/Toast'
import { ThemeProvider } from '@/hooks/useTheme'
import { AuthContext, type AuthValue } from '@/hooks/useAuth'
import { StoryPage } from '@/components/layout/StoryPage'
import { policies } from '@/content/policies'
import '@/index.css'

const one = policies[0]
const out = { profile: null, session: null, loading: false } as unknown as AuthValue

createRoot(document.getElementById('root')!).render(
  <MemoryRouter initialEntries={[`/policies/${one.slug}`]}>
    <ThemeProvider>
      <AuthContext.Provider value={out}>
        <ToastProvider>
          <StoryPage
            eyebrow={one.eyebrow}
            title={one.title}
            intro={one.intro}
            updated={one.updated}
            sections={one.sections}
            footnote={one.footnote}
          />
        </ToastProvider>
      </AuthContext.Provider>
    </ThemeProvider>
  </MemoryRouter>,
)
