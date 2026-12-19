
import { useCallback, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  type Connection,
  type Edge,
  type Node,
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";
import "./KnowledgeGraphPage.css";
import DeleteConfirm from "../../components/DeleteConfirm";

const initialNodes: Node[] = [
  {
    id: "1",
    position: { x: 250, y: 50 },
    data: { label: "React Development" },
    style: { background: "#30234f", color: "#fff", border: "1px solid #8b5cf6" },
  },
  {
    id: "2",
    position: { x: 50, y: 200 },
    data: { label: "JavaScript" },
    style: { background: "#202638", color: "#fff", border: "1px solid #64748b" },
  },
  {
    id: "3",
    position: { x: 450, y: 200 },
    data: { label: "TypeScript" },
    style: { background: "#202638", color: "#fff", border: "1px solid #64748b" },
  },
  {
    id: "4",
    position: { x: 250, y: 350 },
    data: { label: "Frontend Projects" },
    style: { background: "#173b36", color: "#fff", border: "1px solid #34d399" },
  },
  {
    id: "5",
    position: { x: 50, y: 500 },
    data: { label: "HTML & CSS" },
    style: { background: "#202638", color: "#fff", border: "1px solid #64748b" },
  },
  {
    id: "6",
    position: { x: 450, y: 500 },
    data: { label: "UI Design" },
    style: { background: "#202638", color: "#fff", border: "1px solid #64748b" },
  },
];

const initialEdges: Edge[] = [
  { id: "e1-2", source: "1", target: "2", animated: true },
  { id: "e1-3", source: "1", target: "3", animated: true },
  { id: "e2-4", source: "2", target: "4" },
  { id: "e3-4", source: "3", target: "4" },
  { id: "e4-5", source: "4", target: "5" },
  { id: "e4-6", source: "4", target: "6" },
];

function KnowledgeGraphPage() {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((currentEdges) => addEdge(connection, currentEdges));
    },
    [setEdges]
  );

  function deleteSelectedNode() {
    if (!selectedNode) return;

    const nodeId = selectedNode.id;

    setNodes((currentNodes) =>
      currentNodes.filter((node) => node.id !== nodeId)
    );

    setEdges((currentEdges) =>
      currentEdges.filter(
        (edge) => edge.source !== nodeId && edge.target !== nodeId
      )
    );

    setSelectedNode(null);
  }

  return (
    <div className="graph-page">
      <div className="graph-header">
        <div>
          <div className="graph-eyebrow">DISCOVER CONNECTIONS</div>
          <h1>Knowledge Graph</h1>
          <p>Explore how your ideas and knowledge connect.</p>
        </div>

        <div className="graph-stats">
          <div>
            <strong>{nodes.length}</strong>
            <span>Nodes</span>
          </div>
          <div>
            <strong>{edges.length}</strong>
            <span>Connections</span>
          </div>
        </div>
      </div>

      <div className="graph-legend">
        <span><i className="legend-purple" /> Main topics</span>
        <span><i className="legend-blue" /> Concepts</span>
        <span><i className="legend-green" /> Projects</span>
      </div>

      {selectedNode && (
        <div className="graph-selection-toolbar">
          <span>
            Selected: <strong>{String(selectedNode.data.label)}</strong>
          </span>

          <DeleteConfirm
            label="Delete selected node"
            title="Delete this topic?"
            description="Its connected relationships will also be removed."
            onConfirm={deleteSelectedNode}
          />
        </div>
      )}

      <div className="graph-canvas">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={(_, node) => setSelectedNode(node)}
          onPaneClick={() => setSelectedNode(null)}
          fitView
        >
          <Background color="#34394b" gap={22} />
          <Controls />
          <MiniMap
            nodeColor={(node) => {
              if (node.id === "1") return "#8b5cf6";
              if (node.id === "4") return "#34d399";
              return "#64748b";
            }}
          />
        </ReactFlow>
      </div>
    </div>
  );
}

export default KnowledgeGraphPage;
