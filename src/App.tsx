
import { useState, useEffect } from 'react'
import './App.css'

interface Size {
  name: string
  price: number
}

interface MenuItem {
  number?: string
  name: string
  description?: string
  note?: string
  price?: number
  sizes?: Size[]
  isAvailable: boolean
  isAlcoholic?: boolean
  allergens?: string[]
}

interface Category {
  title: string
  displayOrder: number
  isActive: boolean
  description?: string
  note?: string
  items: MenuItem[]
}

interface MenuData {
  [key: string]: Category
}

interface AllergenData {
  letters: { [key: string]: string }
  numbers: { [key: string]: string }
}

function App() {
  const [menuData, setMenuData] = useState<MenuData | null>(null)
  const [allergenData, setAllergenData] = useState<AllergenData | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const phoneNumber = '04522 7895784'

  useEffect(() => {
    fetch('/menu-data.json')
      .then(response => response.json())
      .then(data => {
        setMenuData(data.menuData)
        setAllergenData(data.allergens)
        setLoading(false)
      })
      .catch(error => {
        console.error('Fehler beim Laden der Speisekarte:', error)
        setLoading(false)
      })
  }, [])

  useEffect(() => {
    const handleScroll = () => {
      if (!menuData) return

      const categories = Object.entries(menuData)
        .filter(([, category]) => category.isActive)
        .sort((a, b) => (a[1].displayOrder || 0) - (b[1].displayOrder || 0))

      for (const [key] of categories) {
        const element = document.getElementById(key)
        if (element) {
          const rect = element.getBoundingClientRect()
          if (rect.top >= 0 && rect.top <= window.innerHeight / 2) {
            setActiveCategory(key)

            // Scroll the active category button into view
            const navButton = document.querySelector(`.category-nav-button[data-category="${key}"]`)
            if (navButton) {
              navButton.scrollIntoView({
                behavior: 'smooth',
                block: 'nearest',
                inline: 'center'
              })
            }
            break
          }
        }
      }
    }

    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [menuData])

  const formatPrice = (price: number): string => {
    return new Intl.NumberFormat('de-DE', {
      style: 'currency',
      currency: 'EUR'
    }).format(price)
  }

  const formatAllergens = (allergens?: string[]): JSX.Element | null => {
    if (!allergens || allergens.length === 0) return null

    // Remove duplicates while preserving order
    const uniqueAllergens = [...new Set(allergens)]

    return (
      <sup className="allergens">
        {uniqueAllergens.map((code, index) => (
          <span key={index}>
            {code}
            {index < uniqueAllergens.length - 1 ? ',' : ''}
          </span>
        ))}
      </sup>
    )
  }

  const handleCall = (): void => {
    window.location.href = `tel:${phoneNumber.replace(/\s/g, '')}`
  }

  const smoothScrollTo = (targetPosition: number, duration: number = 1500): void => {
    const startPosition = window.pageYOffset
    const distance = targetPosition - startPosition
    let startTime: number | null = null

    const easeInOutCubic = (t: number): number => {
      return t < 0.5
        ? 4 * t * t * t
        : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1
    }

    const animation = (currentTime: number) => {
      if (startTime === null) startTime = currentTime
      const timeElapsed = currentTime - startTime
      const progress = Math.min(timeElapsed / duration, 1)
      const ease = easeInOutCubic(progress)

      window.scrollTo(0, startPosition + distance * ease)

      if (progress < 1) {
        requestAnimationFrame(animation)
      }
    }

    requestAnimationFrame(animation)
  }

  const scrollToCategory = (categoryKey: string): void => {
    const element = document.getElementById(categoryKey)
    if (element) {
      const yOffset = -100
      const targetPosition = element.getBoundingClientRect().top + window.pageYOffset + yOffset
      smoothScrollTo(targetPosition)
    }
  }

  const scrollToTop = (): void => {
    smoothScrollTo(0)
  }

  const scrollToSection = (sectionId: string): void => {
    const element = document.getElementById(sectionId)
    if (element) {
      const headerOffset = 80
      const targetPosition = element.getBoundingClientRect().top + window.pageYOffset - headerOffset
      smoothScrollTo(targetPosition)
    }
  }

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <p>Speisekarte wird geladen...</p>
      </div>
    )
  }

  const sortedCategories = menuData
    ? Object.entries(menuData)
        .filter(([, category]) => category.isActive)
        .sort((a, b) => (a[1].displayOrder || 0) - (b[1].displayOrder || 0))
    : []

  return (
    <div className="app">
      {/* Header Navigation */}
      <header className="header-nav">
        <div className="header-content">
          <div className="header-logo">
            <img src="/oro-logo.png" alt="ORO Pizza" className="header-logo-img" />
          </div>
          <nav className="header-links">
            <button className="header-link" onClick={() => scrollToSection('allergen-info')}>
              Allergene
            </button>
            <button className="header-link" onClick={() => scrollToSection('delivery-info')}>
              Liefergebiete
            </button>
            <button className="header-link" onClick={() => scrollToSection('pickup-bonus')}>
              Selbstabholer-Bonus
            </button>
            <button className="header-link" onClick={() => scrollToSection('contact')}>
              Kontakt & Öffnungszeiten
            </button>
          </nav>
        </div>
      </header>

      {/* Fixed Call Button */}
      <button className="call-button" onClick={handleCall} aria-label="Jetzt anrufen">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
        </svg>
      </button>

      {/* Scroll to Top Button */}
      <button className="scroll-top-button" onClick={scrollToTop} aria-label="Nach oben scrollen">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M18 15l-6-6-6 6"/>
        </svg>
      </button>

      {/* Hero Section */}
      <header className="hero">
        <div className="hero-content">
          <div className="logo-container">
            <img src="/oro-logo.png" alt="ORO Pizza Logo" className="hero-logo" />
          </div>
          <p className="tagline">Authentische italienische Pizza</p>
          <div className="call-to-action">
            <button className="cta-button" onClick={handleCall}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
              </svg>
              {phoneNumber}
            </button>
            <p className="order-hint">Telefonisch bestellen</p>
          </div>
        </div>
      </header>

      {/* Category Navigation */}
      <nav className="category-nav">
        <div className="category-nav-content">
          <h3 className="category-nav-title">Kategorien</h3>
          <div className="category-nav-list">
            {sortedCategories.map(([categoryKey, category]) => (
              <button
                key={categoryKey}
                data-category={categoryKey}
                className={`category-nav-button ${activeCategory === categoryKey ? 'active' : ''}`}
                onClick={() => scrollToCategory(categoryKey)}
              >
                {category.title}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Menu Section */}
      <main className="menu-container">
        {sortedCategories.map(([categoryKey, category]) => (
          <section key={categoryKey} className="menu-category" id={categoryKey}>
            <div className="category-header">
              <h2 className="category-title">{category.title}</h2>
              {category.description && (
                <p className="category-description">{category.description}</p>
              )}
              {category.note && (
                <p className="category-note">{category.note}</p>
              )}
            </div>

            <div className="menu-items">
              {category.items.filter(item => item.isAvailable).map((item, index) => (
                <article key={index} className="menu-item">
                  <div className="item-header">
                    <div className="item-title-row">
                      {item.number && <span className="item-number">#{item.number}</span>}
                      <h3 className="item-name">
                        {item.name} {formatAllergens(item.allergens)}
                      </h3>
                    </div>
                    {item.isAlcoholic && (
                      <span className="alcohol-badge">18+</span>
                    )}
                  </div>

                  {item.description && (
                    <p className="item-description">{item.description}</p>
                  )}

                  {item.note && (
                    <p className="item-note">{item.note}</p>
                  )}

                  <div className="item-pricing">
                    {item.sizes && item.sizes.length > 0 ? (
                      <div className="sizes-list">
                        {item.sizes.map((size, sizeIndex) => (
                          <div key={sizeIndex} className="size-option">
                            <span className="size-name">{size.name}</span>
                            <span className="size-price">{formatPrice(size.price)}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      item.price && <span className="item-price">{formatPrice(item.price)}</span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </main>

      {/* Allergen Information */}
      {allergenData && (
        <section id="allergen-info" className="allergen-info">
          <div className="allergen-container">
            <h2 className="allergen-title">Allergene & Zusatzstoffe</h2>

            <div className="allergen-section">
              <h3 className="allergen-subtitle">Allergene</h3>
              <div className="allergen-grid">
                {Object.entries(allergenData.letters).map(([code, description]) => (
                  <div key={code} className="allergen-item">
                    <span className="allergen-code-label">{code}</span>
                    <span className="allergen-description">{description}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="allergen-section">
              <h3 className="allergen-subtitle">Zusatzstoffe</h3>
              <div className="allergen-grid">
                {Object.entries(allergenData.numbers).map(([code, description]) => (
                  <div key={code} className="allergen-item">
                    <span className="allergen-code-label">{code}</span>
                    <span className="allergen-description">{description}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Delivery Information */}
      <section id="delivery-info" className="delivery-info">
        <div className="delivery-container">
          <h2 className="delivery-title">Liefergebiete & Mindestbestellwerte</h2>

          <div className="delivery-grid">
            <div className="delivery-zone free">
              <div className="zone-badge">Kostenlos</div>
              <p className="zone-areas">24306 Plön</p>
            </div>

            <div className="delivery-zone">
              <div className="zone-badge">10€</div>
              <p className="zone-areas">24306 Bösdorf, Rathjesdorf, Sandkaten, Theresienhof, Stadtheide, Kleinmeinsdorf, Lebrade, Rixdorf, Wittmoldt | 24326 Acheberg, Dersau</p>
            </div>

            <div className="delivery-zone">
              <div className="zone-badge">15€</div>
              <p className="zone-areas">23714 Malente</p>
            </div>

            <div className="delivery-zone">
              <div className="zone-badge">20€</div>
              <p className="zone-areas">24329 Dannau</p>
            </div>

            <div className="delivery-zone">
              <div className="zone-badge">30€</div>
              <p className="zone-areas">23701 Eutin, 23715 Bosau, 24211 Honigsee, 24238 Lammershagen, 24321 Behrensdorf</p>
            </div>

            <div className="delivery-zone">
              <div className="zone-badge">35€</div>
              <p className="zone-areas">24601 Belau</p>
            </div>

            <div className="delivery-zone">
              <div className="zone-badge">40€</div>
              <p className="zone-areas">24638 Schmalensee</p>
            </div>
          </div>

          <div id="pickup-bonus" className="pickup-bonus">
            <h3 className="bonus-title">Selbstabholer-Bonus</h3>
            <p className="bonus-text">Bei jeder Bestellung einen Stempel sammeln.</p>
            <p className="bonus-text">Und sichere dir zwischendurch tolle Rabatte!*</p>
            <p className="bonus-note">*Nur für Selbstabholer</p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="contact" className="footer">
        <div className="footer-content">
          <div className="footer-logo">
            <img src="/oro-logo.png" alt="ORO Pizza Logo" className="footer-logo-img" />
          </div>

          <div className="footer-grid">
            {/* Contact Information */}
            <div className="footer-section">
              <h3 className="footer-section-title">Kontakt</h3>
              <div className="footer-contact">
                <div className="contact-item">
                  <svg className="contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                  </svg>
                  <a href="tel:045227895784" className="contact-link">04522 7895784</a>
                </div>
                <div className="contact-item">
                  <svg className="contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                    <circle cx="12" cy="10" r="3"/>
                  </svg>
                  <span>Bahnhofstr. 14, 24306 Plön</span>
                </div>
                <div className="contact-item">
                  <svg className="contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10"/>
                    <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                  </svg>
                  <a href="https://www.oropizza.de" target="_blank" rel="noopener noreferrer" className="contact-link">www.oropizza.de</a>
                </div>
                <div className="contact-item">
                  <svg className="contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                    <polyline points="22,6 12,13 2,6"/>
                  </svg>
                  <a href="mailto:kontakt@oropizza.de" className="contact-link">kontakt@oropizza.de</a>
                </div>
              </div>
            </div>

            {/* Opening Hours */}
            <div className="footer-section">
              <h3 className="footer-section-title">Öffnungszeiten</h3>
              <div className="opening-hours">
                <div className="hours-item">
                  <svg className="hours-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10"/>
                    <polyline points="12 6 12 12 16 14"/>
                  </svg>
                  <div>
                    <p className="hours-label">Mo-So & Feiertage</p>
                    <p className="hours-time">10:45 - 22:45</p>
                  </div>
                </div>
                <div className="hours-item delivery">
                  <svg className="hours-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="1" y="3" width="15" height="13"/>
                    <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/>
                    <circle cx="5.5" cy="18.5" r="2.5"/>
                    <circle cx="18.5" cy="18.5" r="2.5"/>
                  </svg>
                  <div>
                    <p className="hours-label">Lieferzeiten</p>
                    <p className="hours-time">11:00 - 22:45</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="footer-bottom">
            <p className="footer-text">© 2024 ORO Pizza. Alle Rechte vorbehalten.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default App
