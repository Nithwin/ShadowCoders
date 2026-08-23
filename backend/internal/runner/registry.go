package runner

import (
	"fmt"
	"sync"
	"time"
)

// ExecutorRegistry manages active worker nodes in memory with thread-safe locking
type ExecutorRegistry struct {
	mu    sync.RWMutex
	nodes map[string]*ExecutorNode
}

var GlobalRegistry = NewRegistry()

func NewRegistry() *ExecutorRegistry {
	r := &ExecutorRegistry{
		nodes: make(map[string]*ExecutorNode),
	}
	// Start background cleanup ticker to mark stale nodes offline after 30s
	go r.startStaleNodeCleanup()
	return r
}

// RegisterNode adds or updates a worker node in the registry
func (r *ExecutorRegistry) RegisterNode(req RegisterRequest) {
	r.mu.Lock()
	defer r.mu.Unlock()

	r.nodes[req.ID] = &ExecutorNode{
		ID:             req.ID,
		URL:            req.URL,
		Languages:      req.Languages,
		MaxConcurrency: req.MaxConcurrency,
		ActiveJobs:     0,
		Status:         "ONLINE",
		LastHeartbeat:  time.Now(),
	}
	fmt.Printf("🟢 [ExecutorRegistry] Registered Worker Node: %s at %s\n", req.ID, req.URL)
}

// DeregisterNode removes a worker node upon graceful shutdown (Ctrl+C)
func (r *ExecutorRegistry) DeregisterNode(id string) {
	r.mu.Lock()
	defer r.mu.Unlock()

	delete(r.nodes, id)
	fmt.Printf("🔴 [ExecutorRegistry] Deregistered Worker Node: %s\n", id)
}

// HeartbeatNode updates last heartbeat timestamp and active job count for a node
func (r *ExecutorRegistry) HeartbeatNode(req HeartbeatRequest) bool {
	r.mu.Lock()
	defer r.mu.Unlock()

	node, exists := r.nodes[req.ID]
	if !exists {
		return false
	}

	node.LastHeartbeat = time.Now()
	node.ActiveJobs = req.ActiveJobs
	if node.Status == "OFFLINE" {
		node.Status = "ONLINE"
	}
	return true
}

// GetLeastLoadedWorker selects the online worker with the lowest active jobs count
func (r *ExecutorRegistry) GetLeastLoadedWorker(language string) (*ExecutorNode, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	var bestNode *ExecutorNode
	minJobs := int(^uint(0) >> 1) // max int

	for _, node := range r.nodes {
		if node.Status != "ONLINE" {
			continue
		}

		// Check if language is supported by worker
		supported := false
		for _, lang := range node.Languages {
			if lang == language {
				supported = true
				break
			}
		}
		if !supported {
			continue
		}

		if node.ActiveJobs < minJobs {
			minJobs = node.ActiveJobs
			bestNode = node
		}
	}

	if bestNode == nil {
		return nil, fmt.Errorf("no active code executor nodes available for language: %s", language)
	}

	return bestNode, nil
}

// ListNodes returns all registered worker nodes for monitoring
func (r *ExecutorRegistry) ListNodes() []*ExecutorNode {
	r.mu.RLock()
	defer r.mu.RUnlock()

	list := make([]*ExecutorNode, 0, len(r.nodes))
	for _, n := range r.nodes {
		list = append(list, n)
	}
	return list
}

// startStaleNodeCleanup periodically removes or marks nodes OFFLINE if heartbeat is missing > 30s
func (r *ExecutorRegistry) startStaleNodeCleanup() {
	ticker := time.NewTicker(10 * time.Second)
	for range ticker.C {
		r.mu.Lock()
		now := time.Now()
		for id, node := range r.nodes {
			if now.Sub(node.LastHeartbeat) > 30*time.Second {
				fmt.Printf("⚠️ [ExecutorRegistry] Node %s missed heartbeat (>30s) — marking OFFLINE\n", id)
				node.Status = "OFFLINE"
			}
		}
		r.mu.Unlock()
	}
}
