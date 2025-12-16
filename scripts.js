document.addEventListener('DOMContentLoaded', function() {
    const lanesContainer = document.getElementById('lanesContainer');
    const subredditInput = document.getElementById('subredditInput');
    const addLaneBtn = document.getElementById('addLaneBtn');
    
    let lanes = [];
    const STORAGE_KEY = 'redditClientLanes';
    
    // Cargar carriles guardados desde localStorage
    loadLanes();
    
    // Actualizar estado del botón según la entrada
    subredditInput.addEventListener('input', updateAddButtonState);
    
    // Añadir nuevo carril al hacer clic en el botón
    addLaneBtn.addEventListener('click', addNewLane);
    
    // Permitir añadir carril con la tecla Enter
    subredditInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter' && addLaneBtn.disabled === false) {
            addNewLane();
        }
    });
    
    function updateAddButtonState() {
        addLaneBtn.disabled = !subredditInput.value.trim();
    }
    
    function addNewLane() {
        const subredditName = subredditInput.value.trim().toLowerCase();
        
        // Validar que no esté vacío
        if (!subredditName) return;
        
        // Verificar si ya existe el carril
        if (lanes.some(lane => lane.name === subredditName)) {
            showError(`El subreddit "${subredditName}" ya está en tus carriles`);
            return;
        }
        
        // Limpiar el campo de entrada
        subredditInput.value = '';
        updateAddButtonState();
        
        // Crear y añadir el nuevo carril
        createLane(subredditName);
    }
    
    function createLane(subredditName) {
        const laneId = 'lane-' + Date.now();
        const lane = {
            id: laneId,
            name: subredditName,
            posts: []
        };
        
        lanes.push(lane);
        saveLanes();
        renderLane(lane);
        fetchPosts(subredditName, laneId);
    }
    
    function renderLane(lane) {
        const laneElement = document.createElement('div');
        laneElement.className = 'lane';
        laneElement.id = lane.id;
        
        laneElement.innerHTML = `
            <div class="lane-header">
                <div class="lane-title">/r/${lane.name}</div>
                <div class="lane-actions">
                    <button class="lane-btn refresh-btn" data-lane-id="${lane.id}">
                        <i class="fas fa-sync-alt"></i> Actualizar
                    </button>
                    <button class="lane-btn delete-btn" data-lane-id="${lane.id}">
                        <i class="fas fa-trash"></i> Eliminar
                    </button>
                </div>
            </div>
            <div class="posts-container">
                <div class="loading">
                    <div class="spinner"></div>
                    <p>Cargando publicaciones de /r/${lane.name}...</p>
                </div>
            </div>
        `;
        
        lanesContainer.appendChild(laneElement);
        
        // Añadir event listeners a los botones del carril
        laneElement.querySelector('.refresh-btn').addEventListener('click', function() {
            const laneId = this.getAttribute('data-lane-id');
            refreshLane(laneId);
        });
        
        laneElement.querySelector('.delete-btn').addEventListener('click', function() {
            const laneId = this.getAttribute('data-lane-id');
            deleteLane(laneId);
        });
    }
    
    function renderPosts(laneId, posts) {
        const laneElement = document.getElementById(laneId);
        if (!laneElement) return;
        
        const postsContainer = laneElement.querySelector('.posts-container');
        
        if (!posts || posts.length === 0) {
            postsContainer.innerHTML = '<div class="empty-message">No se encontraron publicaciones en este subreddit</div>';
            return;
        }
        
        let postsHTML = '';
        
        posts.forEach(post => {
            postsHTML += `
                <div class="post">
                    <div class="post-title">${post.title}</div>
                    <div class="post-meta">
                        <span class="post-author">u/${post.author}</span>
                        <span class="post-votes">
                            <i class="fas fa-arrow-up"></i> ${post.ups}
                        </span>
                    </div>
                    <a href="https://reddit.com${post.permalink}" target="_blank" class="post-link">
                        <i class="fas fa-external-link-alt"></i> Ver en Reddit
                    </a>
                </div>
            `;
        });
        
        postsContainer.innerHTML = postsHTML;
    }
    
    async function fetchPosts(subredditName, laneId) {
        try {
            const response = await fetch(`https://www.reddit.com/r/${subredditName}.json?limit=10`);
            
            if (!response.ok) {
                throw new Error(`Error ${response.status}: ${response.statusText}`);
            }
            
            const data = await response.json();
            
            if (!data.data || !data.data.children || data.data.children.length === 0) {
                throw new Error(`No se encontraron publicaciones en /r/${subredditName}`);
            }
            
            const posts = data.data.children.map(child => {
                const post = child.data;
                return {
                    title: post.title.length > 100 ? post.title.substring(0, 100) + '...' : post.title,
                    author: post.author,
                    ups: post.ups,
                    permalink: post.permalink
                };
            });
            
            // Actualizar el carril con las publicaciones
            const laneIndex = lanes.findIndex(lane => lane.id === laneId);
            if (laneIndex !== -1) {
                lanes[laneIndex].posts = posts;
                saveLanes();
            }
            
            renderPosts(laneId, posts);
            
        } catch (error) {
            console.error('Error fetching posts:', error);
            showErrorInLane(laneId, error.message);
        }
    }
    
    function refreshLane(laneId) {
        const lane = lanes.find(lane => lane.id === laneId);
        if (!lane) return;
        
        const laneElement = document.getElementById(laneId);
        const postsContainer = laneElement.querySelector('.posts-container');
        
        // Mostrar estado de carga
        postsContainer.innerHTML = `
            <div class="loading">
                <div class="spinner"></div>
                <p>Actualizando publicaciones de /r/${lane.name}...</p>
            </div>
        `;
        
        fetchPosts(lane.name, laneId);
    }
    
    function deleteLane(laneId) {
        // Eliminar del array
        lanes = lanes.filter(lane => lane.id !== laneId);
        
        // Eliminar del DOM
        const laneElement = document.getElementById(laneId);
        if (laneElement) {
            laneElement.remove();
        }
        
        saveLanes();
    }
    
    function showErrorInLane(laneId, message) {
        const laneElement = document.getElementById(laneId);
        if (!laneElement) return;
        
        const postsContainer = laneElement.querySelector('.posts-container');
        postsContainer.innerHTML = `
            <div class="error-message">
                <strong>Error al cargar /r/${lanes.find(l => l.id === laneId)?.name}</strong>
                <p>${message}</p>
                <button class="lane-btn" style="margin-top: 10px;" data-lane-id="${laneId}">
                    <i class="fas fa-sync-alt"></i> Reintentar
                </button>
            </div>
        `;
        
        postsContainer.querySelector('.lane-btn').addEventListener('click', function() {
            refreshLane(laneId);
        });
    }
    
    function showError(message) {
        // Crear elemento de error temporal
        const errorElement = document.createElement('div');
        errorElement.className = 'error-message';
        errorElement.innerHTML = `<strong>Error:</strong> ${message}`;
        errorElement.style.marginBottom = '20px';
        
        // Insertar después del contenedor de añadir carril
        const addLaneContainer = document.querySelector('.add-lane-container');
        addLaneContainer.parentNode.insertBefore(errorElement, addLaneContainer.nextSibling);
        
        // Eliminar después de 5 segundos
        setTimeout(() => {
            if (errorElement.parentNode) {
                errorElement.parentNode.removeChild(errorElement);
            }
        }, 5000);
    }
    
    function saveLanes() {
        const lanesToSave = lanes.map(lane => ({
            id: lane.id,
            name: lane.name
        }));
        
        localStorage.setItem(STORAGE_KEY, JSON.stringify(lanesToSave));
    }
    
    function loadLanes() {
        const savedLanes = localStorage.getItem(STORAGE_KEY);
        
        if (savedLanes) {
            try {
                const parsedLanes = JSON.parse(savedLanes);
                
                parsedLanes.forEach(lane => {
                    createLane(lane.name);
                });
            } catch (error) {
                console.error('Error al cargar carriles guardados:', error);
            }
        } else {
            // Cargar algunos subreddits por defecto
            const defaultSubreddits = ['learnprogramming', 'javascript', 'webdev'];
            
            defaultSubreddits.forEach(subreddit => {
                createLane(subreddit);
            });
        }
    }
    
    // Inicializar estado del botón
    updateAddButtonState();
});