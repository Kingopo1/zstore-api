function reveal() {
  var reveals = document.querySelectorAll(".reveal");

  for (var i = 0; i < reveals.length; i++) {
    var windowHeight = window.innerHeight;
    var elementTop = reveals[i].getBoundingClientRect().top;
    var elementVisible = 150; // Elemen muncul setelah di-scroll 150px

    if (elementTop < windowHeight - elementVisible) {
      reveals[i].classList.add("active");
    }
  }
}

// Menjalankan fungsi saat halaman di-scroll
window.addEventListener("scroll", reveal);

// Menjalankan fungsi sekali saat halaman baru dibuka
reveal();

