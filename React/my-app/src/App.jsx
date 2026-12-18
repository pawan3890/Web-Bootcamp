import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Homepage } from "./pages/home";
import { Aboutpage } from "./pages/about";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Homepage />} />
        <Route path="/about" element={<Aboutpage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
