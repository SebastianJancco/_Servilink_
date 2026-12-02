document.addEventListener("DOMContentLoaded", function () {

    // =====================================================
    // RECUPERAR SESIÓN DEL CLIENTE
    // =====================================================

    let sesion = null;

    try {
        sesion = JSON.parse(
            sessionStorage.getItem("servilink_session")
        );
    } catch (error) {
        sesion = null;
    }


    const nombreCliente =
        document.getElementById("nombreCliente");

    const perfilNombre =
        document.getElementById("perfilNombre");

    const inicialCliente =
        document.getElementById("inicialCliente");


    if (sesion && sesion.role === "cliente") {

        const nombre =
            sesion.nombre || "Cliente";

        nombreCliente.textContent =
            nombre.split(" ")[0];

        perfilNombre.textContent =
            nombre;

        inicialCliente.textContent =
            nombre.charAt(0).toUpperCase();


        cargarDatosCliente(
            sesion.id
        );

    }



    // =====================================================
    // DATOS REGISTRADOS DEL CLIENTE
    // =====================================================

    function cargarDatosCliente(id) {

        let clientes = [];

        try {

            clientes = JSON.parse(
                localStorage.getItem(
                    "servilink_clientes"
                ) || "[]"
            );

        } catch (error) {

            clientes = [];

        }


        const cliente =
            clientes.find(
                function (item) {
                    return item.id === id;
                }
            );


        if (!cliente) {
            return;
        }


        if (cliente.cel) {

            document.getElementById(
                "perfilCelular"
            ).textContent = cliente.cel;

        }


        if (cliente.correo) {

            document.getElementById(
                "perfilCorreo"
            ).textContent = cliente.correo;

        }


        if (cliente.distrito) {

            document.getElementById(
                "perfilDistrito"
            ).textContent = cliente.distrito;

        }

    }



    // =====================================================
    // CERRAR SESIÓN
    // =====================================================

    const cerrar =
        document.getElementById(
            "btnCerrarSesion"
        );


    cerrar.addEventListener(
        "click",
        function () {

            sessionStorage.removeItem(
                "servilink_session"
            );

            window.location.href =
                "login.html";

        }
    );



    // =====================================================
    // ELEGIR TRABAJADOR
    // =====================================================

    const botones =
        document.querySelectorAll(
            ".elegir-trabajador"
        );


    botones.forEach(
        function (boton) {

            boton.addEventListener(
                "click",
                function () {

                    const nombre =
                        boton.dataset.nombre;


                    mostrarMensaje(
                        "Seleccionaste a " +
                        nombre +
                        " para realizar el servicio."
                    );


                    boton.textContent =
                        "Prestador elegido";


                    boton.disabled =
                        true;

                }
            );

        }
    );



    // =====================================================
    // CALIFICACIÓN POR ESTRELLAS
    // =====================================================

    const estrellas =
        document.querySelectorAll(
            "#estrellas button"
        );


    let valorCalificacion =
        0;


    estrellas.forEach(
        function (estrella) {

            estrella.addEventListener(
                "click",
                function () {

                    valorCalificacion =
                        Number(
                            estrella.dataset.value
                        );


                    estrellas.forEach(
                        function (item) {

                            const valor =
                                Number(
                                    item.dataset.value
                                );


                            item.classList.toggle(
                                "seleccionada",
                                valor <= valorCalificacion
                            );

                        }
                    );

                }
            );

        }
    );



    // =====================================================
    // ENVIAR CALIFICACIÓN
    // =====================================================

    const enviar =
        document.getElementById(
            "enviarCalificacion"
        );


    enviar.addEventListener(
        "click",
        function () {

            if (valorCalificacion === 0) {

                mostrarMensaje(
                    "Selecciona primero una cantidad de estrellas."
                );

                return;

            }


            mostrarMensaje(
                "Gracias. Tu calificación fue registrada."
            );


            enviar.textContent =
                "Calificación enviada";


            enviar.disabled =
                true;

        }
    );



    // =====================================================
    // MENSAJES
    // =====================================================

    function mostrarMensaje(texto) {

        const toast =
            document.getElementById(
                "mensajeToast"
            );


        toast.textContent =
            texto;


        toast.classList.add(
            "visible"
        );


        setTimeout(
            function () {

                toast.classList.remove(
                    "visible"
                );

            },
            3000
        );

    }

});