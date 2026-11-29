import SwiftUI

/// Las seis secciones de la web, cada una con su ruta (HashRouter: app://local/index.html#/precios).
// Correccion - Poll: no habia pestana de Inicio; ahora es la primera, como en la web y en Android.
enum Seccion: String, CaseIterable, Hashable {
    case inicio = "/"           // página de módulos
    case sembrar = "/sembrar"
    case precios = "/precios"
    case alertas = "/alertas"
    case cursos = "/capacitaciones"
    case finca = "/mi-finca"
}

/// Verde bosque de la marca (tokens `primario`, claro y oscuro).
private let primario = Color(UIColor { $0.userInterfaceStyle == .dark
    ? UIColor(red: 0.37, green: 0.76, blue: 0.49, alpha: 1)   // #5fc27d
    : UIColor(red: 0.12, green: 0.35, blue: 0.21, alpha: 1)   // #1f5a35
})

/// Cascarón nativo: iOS dibuja la barra de pestañas con vidrio líquido real;
/// el contenido de cada pestaña es la web empaquetada dentro de la app (funciona sin internet).
// Correccion - Poll: el boton "Reportar una plaga" quedaba sobre la barra en todas las pantallas; se quito (reportar
// sigue en Inicio, Mi finca, cada siembra y el dron).
// Correccion - Poll: la app ahora abre en Inicio, la primera pestana.
struct ContentView: View {
    @State private var seccion: Seccion = .inicio
    @State private var webs = Webs()

    /// Mismo idioma que eligió la persona en Ajustes (la web lo avisa).
    private func texto(_ es: String, _ en: String) -> String { webs.ingles ? en : es }

    var body: some View {
        TabView(selection: $seccion) {
            Tab(texto("Inicio", "Home"), systemImage: "square.grid.2x2", value: .inicio) { pagina(.inicio) }
            Tab(texto("Sembrar", "Plant"), systemImage: "leaf", value: .sembrar) { pagina(.sembrar) }
            Tab(texto("Precios", "Prices"), systemImage: "chart.bar", value: .precios) { pagina(.precios) }
            Tab(texto("Tiempo", "Weather"), systemImage: "cloud.sun", value: .alertas) { pagina(.alertas) } // pronóstico + alertas
            Tab(texto("Cursos", "Courses"), systemImage: "graduationcap", value: .cursos) { pagina(.cursos) }
            Tab(texto("Mi finca", "My farm"), systemImage: "house", value: .finca) { pagina(.finca) }
        }
        .tint(primario)
        // Mismo tema que en Ajustes (nil = el del teléfono).
        .preferredColorScheme(webs.oscuro.map { $0 ? .dark : .light })
    }

    private func pagina(_ s: Seccion) -> some View {
        // El contenido pasa por debajo del vidrio (así se ve el efecto); la web recibe el margen como safe area.
        PaginaWeb(web: webs.vista(s)).ignoresSafeArea(.container, edges: .bottom)
    }
}
